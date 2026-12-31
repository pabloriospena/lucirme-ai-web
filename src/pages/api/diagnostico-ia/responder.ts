import type { APIRoute } from "astro";
import { ruta } from "../../../lib/diagnostico-ia/pagina.ts";
import { responder } from "../../../lib/diagnostico-ia/servidor.ts";

export const prerender = false;
export const POST: APIRoute = ruta((db, cuerpo, _cookie, ctx) => responder(db, cuerpo, ctx));
