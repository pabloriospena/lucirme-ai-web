// Agrega a MailerLite a quien empieza un camino (pedido de Productos y funnel, 9 dic 2026).
// Reglas: solo si la persona aceptó la casilla de correos (preferencia correos-contenido) y solo si el envío está
// encendido con MAILERLITE_SYNC_CAMINOS=1. Los campos camino, paso, siguiente_paso_titulo, siguiente_paso_url,
// Los campos camino, paso, siguiente_paso_titulo y siguiente_paso_url se crearon en MailerLite el 9 dic 2026; utm_source y segmento usan utm_source_ruta_web y segmento_ruta_web. Un fallo aquí nunca tumba el progreso.
import { RUTA_CLAUDE_DATA, SLUGS_RUTA_CLAUDE } from "../data/ruta-claude.ts";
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

// Paso que sigue en el camino Claude. Evidencia se suma cuando sus pasos guarden progreso.
export const siguienteDe = (slug: string): Siguiente | undefined => {
  const i = RUTA_CLAUDE_DATA.findIndex((x) => x.slug === slug);
  const sig = i >= 0 ? RUTA_CLAUDE_DATA[i + 1] : undefined;
  return sig ? { titulo: sig.titulo, url: sig.href } : undefined;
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
