// Lo que comparten las páginas y las rutas: el idioma, la base de datos y el estado con el que arranca cada pantalla.
import type { APIContext } from "astro";
import { json, personaDe } from "../cuenta-peticion.ts";
import { usuarioId } from "../progreso-db.ts";
import { LINKS } from "../constants.js";
import { hayBaseDeDatos, sql } from "../db.ts";
import { contar } from "../limite.ts";
import { COOKIE_LLAVES, hayDiagnostico } from "./datos.ts";
import type { Contexto, Salida } from "./servidor.ts";
import type { Estado, Idioma, Pantalla } from "./vistas.ts";

/** Sin precio ni cobro. En producción el informe completo se pide por WhatsApp; fuera de producción se abre solo, para probarlo. */
export const cobroAbierto = () => process.env.VERCEL_ENV !== "production";

export const idiomaDeVisita = (url: URL, cookie?: string): Idioma => ((url.searchParams.get("lang") ?? cookie) === "en" ? "en" : "es");

export const haySesion = (locals: any) => {
  try { return Boolean((typeof locals.auth === "function" ? locals.auth() : locals.auth)?.userId); } catch { return false; }
};

/** La cuenta (usuarios.id) de la sesión. Sin sesión no hay; si la base falla, lanza. */
export const cuentaDe = async (locals: any): Promise<string | undefined> => {
  if (!haySesion(locals)) return undefined;
  const p = await personaDe(locals);
  return p ? usuarioId({ clerkUserId: p.clerkUserId, email: p.email }) : undefined;
};

export const estadoBase = (pantalla: Pantalla, url: URL, cookie?: string, locals?: any): Estado => ({
  sesion: locals ? haySesion(locals) : false,
  pantalla, lang: idiomaDeVisita(url, cookie), group: "level", base: url.origin,
  whatsapp: LINKS.whatsapp || "https://wa.me/573053046180",
});

export const base = async () => {
  if (!hayBaseDeDatos()) return null;
  const db = sql();
  return (await hayDiagnostico(db).catch(() => false)) ? db : null;
};

/** Envuelve una ruta POST: lee el JSON, arma el contexto y deja la cookie de las llaves. */
export const ruta = (hacer: (db: NonNullable<Awaited<ReturnType<typeof base>>>, cuerpo: any, cookie: string | undefined, ctx: Contexto) => Promise<Salida>) =>
  async ({ request, cookies, url, clientAddress, locals }: APIContext) => {
    if (Number(request.headers.get("content-length")) > 10_000) return json({ error: "El envío es demasiado grande." }, 413);
    const cuerpo = await request.json().catch(() => undefined);
    if (!cuerpo || typeof cuerpo !== "object") return json({ error: "No llegó la información." }, 400);
    const db = await base();
    if (!db) return json({ error: "No disponible en este momento. Intenta en unos minutos." }, 503);
    let quien = "anon";
    try { quien = clientAddress; } catch {}
    try {
      const s = await hacer(db, cuerpo, cookies.get(COOKIE_LLAVES)?.value, { contar, quien, cobroAbierto: cobroAbierto(), cuenta: () => cuentaDe(locals) });
      if (s.llaves) cookies.set(COOKIE_LLAVES, s.llaves, { path: "/", httpOnly: true, sameSite: "lax", secure: url.protocol === "https:", maxAge: 60 * 60 * 24 * 400 });
      return json(s.cuerpo, s.status);
    } catch (e) {
      console.error("[diagnostico-ia]", e);
      return json({ error: "No se pudo hacer. Intenta de nuevo." }, 500);
    }
  };
