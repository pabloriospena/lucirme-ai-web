// Cuenta un toque en una opción de Lucki. Una vez por opción, por dirección y por día, para que nadie suba una sola.
// La dirección solo sirve para ese límite en memoria o Redis y no se guarda en la base.
import type { APIRoute } from "astro";
import { anotarToque, esTema } from "../../lib/lucki-orden.ts";
import { contar } from "../../lib/limite.ts";

export const prerender = false;

export const POST: APIRoute = async ({ request, clientAddress }) => {
  let datos: any;
  try { datos = await request.json(); } catch { return new Response(null, { status: 400 }); }
  if (!esTema(datos?.opcion)) return new Response(null, { status: 400 });
  const ip = (request.headers.get("x-forwarded-for") || clientAddress || "anon").split(",")[0].trim();
  if ((await contar(`toque:${datos.opcion}:${ip}`, 86400)) === 1) await anotarToque(datos.opcion);
  return new Response(null, { status: 204 });
};
