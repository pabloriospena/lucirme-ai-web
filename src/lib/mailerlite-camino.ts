// Agrega a MailerLite a quien empieza un camino (pedido de Productos y funnel, 9 dic 2026).
// Reglas: solo si la persona aceptó la casilla de correos (preferencia correos-contenido) y solo si el envío está
// encendido con MAILERLITE_SYNC_CAMINOS=1. Los campos camino, paso, siguiente_paso_titulo, siguiente_paso_url,
// 10 dic 2026: encendido con el sí de Pablo. Los pasos gratis de Claude y Evidencia guardan que la persona los abrió.
// Los campos camino, paso, siguiente_paso_titulo y siguiente_paso_url se crearon en MailerLite el 9 dic 2026; utm_source y segmento usan utm_source_ruta_web y segmento_ruta_web. Un fallo aquí nunca tumba el progreso.
import { RUTA_CLAUDE_DATA, SLUGS_RUTA_CLAUDE } from "../data/ruta-claude.ts";
import { RUTA_EVIDENCIA_DATA } from "../data/ruta-evidencia.ts";
import type { Db } from "./cuenta-datos.ts";

const ML = "https://connect.mailerlite.com/api/subscribers";

export type CaminoCorreo = "claude" | "evidencia";

export const caminoDeSlug = (slug: string): CaminoCorreo | undefined => {
  if (SLUGS_RUTA_CLAUDE.includes(slug)) return "claude";
  if (slug.startsWith("ruta-evidencia-")) return "evidencia";
  return undefined;
};

const grupoDe = (camino: CaminoCorreo) =>
  (camino === "claude" ? process.env.MAILERLITE_GROUP_CLAUDE : process.env.MAILERLITE_GROUP_EVIDENCIA)?.trim() ?? "";

export interface Siguiente {
  titulo: string;
  url: string;
}

// Los correos necesitan la dirección completa: un enlace /ruta-claude/paso-2 no abre desde MailerLite.
const SITIO = "https://lucirme.com";
const completa = (href: string) => (href.startsWith("http") ? href : SITIO + href);

export const slugEvidencia = (numero: string | number) => `ruta-evidencia-paso-${Number(numero)}`;

// Paso que sigue en el camino Claude o Evidencia, con su dirección completa.
export const siguienteDe = (slug: string): Siguiente | undefined => {
  const i = RUTA_CLAUDE_DATA.findIndex((x) => x.slug === slug);
  if (i >= 0) {
    const sig = RUTA_CLAUDE_DATA[i + 1];
    return sig ? { titulo: sig.titulo, url: completa(sig.href) } : undefined;
  }
  const j = RUTA_EVIDENCIA_DATA.findIndex((x) => slugEvidencia(x.numero) === slug);
  const sigE = j >= 0 ? RUTA_EVIDENCIA_DATA[j + 1] : undefined;
  return sigE?.href ? { titulo: sigE.titulo, url: completa(sigE.href) } : undefined;
};

// Slug del paso gratis que se ve en esta dirección, para guardar que la persona lo abrió. Los de pago no cuentan.
export const pasoGratisDe = (pathname: string): string | undefined => {
  const ruta = pathname.replace(/\/+$/, "");
  const c = RUTA_CLAUDE_DATA.find((x) => x.href === ruta && x.acceso === "gratis");
  if (c) return c.slug;
  const e = RUTA_EVIDENCIA_DATA.find((x) => x.href === ruta && x.acceso === "gratis");
  return e ? slugEvidencia(e.numero) : undefined;
};

export const aceptoCorreos = async (db: Db, usuarioId: string): Promise<boolean> => {
  const filas = await db`select activa from preferencias where usuario_id = ${usuarioId} and clave = 'correos-contenido'`;
  return filas[0]?.activa === true;
};

export const camposDeCamino = (camino: CaminoCorreo, slug: string, utmSource: string | null, siguiente?: Siguiente, segmento?: string | null) => {
  const campos: Record<string, string> = { camino, paso: slug };
  if (siguiente) {
    campos.siguiente_paso_titulo = siguiente.titulo;
    campos.siguiente_paso_url = siguiente.url;
  }
  if (utmSource) campos.utm_source_ruta_web = utmSource;
  if (segmento) campos.segmento_ruta_web = segmento;
  return campos;
};

export const sincronizarCamino = async (
  db: Db,
  p: { usuarioId: string; email: string; slug: string; siguiente?: Siguiente },
  enviar: typeof fetch = fetch,
): Promise<"enviado" | "apagado" | "sin-camino" | "sin-casilla" | "sin-config"> => {
  if (process.env.MAILERLITE_SYNC_CAMINOS !== "1") return "apagado";
  const camino = caminoDeSlug(p.slug);
  if (!camino) return "sin-camino";
  if (!(await aceptoCorreos(db, p.usuarioId))) return "sin-casilla";
  const apiKey = (process.env.MAILERLITE_API_KEY || process.env.MAILERLITE_API_TOKEN || "").trim();
  const grupo = grupoDe(camino);
  if (!apiKey || !grupo) return "sin-config";
  const origen = await db`select origen_utm_source from usuarios where id = ${p.usuarioId}`;
  const fields = camposDeCamino(camino, p.slug, (origen[0]?.origen_utm_source as string | null) ?? null, p.siguiente ?? siguienteDe(p.slug));
  const r = await enviar(ML, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ email: p.email, groups: [grupo], fields }),
  });
  if (!r.ok) throw new Error(`MailerLite ${r.status}`);
  return "enviado";
};

// Grupo de quien marca la casilla al crear su cuenta. Sin MAILERLITE_GROUP_CUENTAS entra sin grupo, y así no
// dispara ninguna automatización.
const grupoCuentas = () => process.env.MAILERLITE_GROUP_CUENTAS?.trim() ?? "";
// Quien además creó la cuenta desde Metas y propósitos entra al grupo Cuentas Metas.
const grupoMetas = () => process.env.MAILERLITE_GROUP_METAS?.trim() ?? "";

export const inscribirCuenta = async (
  email: string, enviar: typeof fetch = fetch, { metas = false }: { metas?: boolean } = {},
): Promise<"enviado" | "apagado" | "sin-config"> => {
  if (process.env.MAILERLITE_SYNC_CAMINOS !== "1") return "apagado";
  const apiKey = (process.env.MAILERLITE_API_KEY || process.env.MAILERLITE_API_TOKEN || "").trim();
  if (!apiKey) return "sin-config";
  const grupos = [grupoCuentas(), metas ? grupoMetas() : ""].filter(Boolean);
  const r = await enviar(ML, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(grupos.length ? { email, groups: grupos } : { email }),
    signal: AbortSignal.timeout(3000),
  });
  if (!r.ok) throw new Error(`MailerLite ${r.status}`);
  return "enviado";
};

// Quien desmarca la casilla de correos sale de los grupos de Claude, Evidencia, cuentas y Metas, sin borrarse de MailerLite
// (decisión de Pablo, 10 dic 2026). Si no existe en MailerLite no hay nada que quitar.
export const quitarDeCaminos = async (
  email: string,
  enviar: typeof fetch = fetch,
): Promise<"quitado" | "apagado" | "no-existe" | "sin-config"> => {
  if (process.env.MAILERLITE_SYNC_CAMINOS !== "1") return "apagado";
  const apiKey = (process.env.MAILERLITE_API_KEY || process.env.MAILERLITE_API_TOKEN || "").trim();
  const grupos = [...(["claude", "evidencia"] as CaminoCorreo[]).map(grupoDe), grupoCuentas(), grupoMetas()].filter(Boolean);
  if (!apiKey || !grupos.length) return "sin-config";
  const cabeceras = { Authorization: `Bearer ${apiKey}`, Accept: "application/json" };
  const r = await enviar(`${ML}/${encodeURIComponent(email)}`, { headers: cabeceras });
  if (r.status === 404) return "no-existe";
  if (!r.ok) throw new Error(`MailerLite ${r.status}`);
  const id = (await r.json())?.data?.id;
  if (!id) return "no-existe";
  for (const g of grupos) {
    const d = await enviar(`${ML}/${id}/groups/${g}`, { method: "DELETE", headers: cabeceras });
    if (!d.ok && d.status !== 404) throw new Error(`MailerLite ${d.status}`);
  }
  return "quitado";
};
