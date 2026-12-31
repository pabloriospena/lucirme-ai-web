// Cuántas personas van, para la pantalla de compartir. Solo para quien tiene la llave.
import type { APIRoute } from "astro";
import { json } from "../../../lib/cuenta-peticion.ts";
import { conLlave, contarRespuestas, COOKIE_LLAVES } from "../../../lib/diagnostico-ia/datos.ts";
import { base } from "../../../lib/diagnostico-ia/pagina.ts";

export const prerender = false;
export const GET: APIRoute = async ({ url, cookies }) => {
  const db = await base();
  const d = db ? await conLlave(db, url.searchParams.get("d") ?? "", cookies.get(COOKIE_LLAVES)?.value) : undefined;
  return db && d ? json({ n: await contarRespuestas(db, d.equipo) }) : json({ error: "No disponible." }, 403);
};
