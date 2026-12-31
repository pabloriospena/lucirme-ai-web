// Lo que comparten las páginas y las rutas: el idioma, la base de datos y el estado con el que arranca cada pantalla.
import type { APIContext } from "astro";
import { json } from "../cuenta-peticion.ts";
import { LINKS } from "../constants.js";
import { hayBaseDeDatos, sql } from "../db.ts";
import { contar } from "../limite.ts";
import { COOKIE_LLAVES, hayDiagnostico } from "./datos.ts";
import type { Contexto, Salida } from "./servidor.ts";
import type { Estado, Idioma, Pantalla } from "./vistas.ts";

/** Sin precio ni cobro. En producción el informe completo se pide por WhatsApp; fuera de producción se abre solo, para probarlo. */
export const cobroAbierto = () => process.env.VERCEL_ENV !== "production";

export const idiomaDeVisita = (url: URL, cookie?: string): Idioma => ((url.searchParams.get("lang") ?? cookie) === "en" ? "en" : "es");

export const estadoBase = (pantalla: Pantalla, url: URL, cookie?: string): Estado => ({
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
  async ({ request, cookies, url, clientAddress }: APIContext) => {
    if (Number(request.headers.get("content-length")) > 10_000) return json({ error: "El envío es demasiado grande." }, 413);
    const cuerpo = await request.json().catch(() => undefined);
    if (!cuerpo || typeof cuerpo !== "object") return json({ error: "No llegó la información." }, 400);
    const db = await base();
    if (!db) return json({ error: "No disponible en este momento. Intenta en unos minutos." }, 503);
    let quien = "anon";
    try { quien = clientAddress; } catch {}
    try {
      const s = await hacer(db, cuerpo, cookies.get(COOKIE_LLAVES)?.value, { contar, quien, cobroAbierto: cobroAbierto() });
      if (s.llaves) cookies.set(COOKIE_LLAVES, s.llaves, { path: "/", httpOnly: true, sameSite: "lax", secure: url.protocol === "https:", maxAge: 60 * 60 * 24 * 400 });
      return json(s.cuerpo, s.status);
    } catch (e) {
      console.error("[diagnostico-ia]", e);
      return json({ error: "No se pudo hacer. Intenta de nuevo." }, 500);
    }
  };
