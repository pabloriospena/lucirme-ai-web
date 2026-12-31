// Cuántas personas van, para la pantalla de compartir. Solo para quien lo creó.
import type { APIRoute } from "astro";
import { json } from "../../../lib/cuenta-peticion.ts";
import { conAcceso, contarRespuestas, COOKIE_LLAVES } from "../../../lib/diagnostico-ia/datos.ts";
import { base, cuentaDe } from "../../../lib/diagnostico-ia/pagina.ts";

export const prerender = false;
export const GET: APIRoute = async ({ url, cookies, locals }) => {
  const db = await base();
  const d = db ? await conAcceso(db, url.searchParams.get("d") ?? "", cookies.get(COOKIE_LLAVES)?.value, () => cuentaDe(locals)) : undefined;
  return db && d ? json({ n: await contarRespuestas(db, d.equipo) }) : json({ error: "No disponible." }, 403);
};
