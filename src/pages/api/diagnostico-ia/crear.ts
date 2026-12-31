import type { APIRoute } from "astro";
import { ruta } from "../../../lib/diagnostico-ia/pagina.ts";
import { crear } from "../../../lib/diagnostico-ia/servidor.ts";

export const prerender = false;
export const POST: APIRoute = ruta(crear);
