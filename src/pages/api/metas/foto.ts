// Lee la foto de una lista de metas y propósitos y devuelve lo leído para revisarlo. No guarda la foto ni las metas.
// Pide sesión. En vista previa también sin ella, porque allí no se puede entrar con la cuenta.
import type { APIRoute } from "astro";
import { enVistaPrevia } from "../../../data/en-venta.ts";
import { registrarAutorizacion } from "../../../lib/autorizaciones.ts";
import { json, personaDe } from "../../../lib/cuenta-peticion.ts";
import { contar } from "../../../lib/limite.ts";
import { hayLectorFoto, leerFoto, MAX_FOTO, mimeDe } from "../../../lib/metas/foto.ts";

export const prerender = false;

const POR_DIA = 8;

export const POST: APIRoute = async ({ locals, request, clientAddress }) => {
  // Solo el contenido de una imagen: un formulario de otra web no puede mandarlo.
  if (!/^image\/(jpeg|png|webp)$/.test(request.headers.get("content-type") ?? "")) return json({ error: "Usa una foto JPG o PNG." }, 400);
  if (request.headers.get("x-metas-acepta") !== "1") return json({ error: "Marca la casilla para leer tu foto." }, 400);
  const persona = await personaDe(locals).catch(() => undefined);
  if (!persona && !enVistaPrevia()) return json({ error: "Entra con tu cuenta para cargar una foto." }, 401);
  if (!hayLectorFoto()) return json({ error: "La lectura de fotos no está disponible en este momento." }, 503);
  let quien = persona?.clerkUserId ?? "";
  try { quien ||= clientAddress; } catch {}
  if ((await contar(`metas:foto:${quien || "anon"}`, 86400)) > POR_DIA) return json({ error: "Llegaste al máximo de fotos por hoy. Prueba mañana." }, 429);
  if (Number(request.headers.get("content-length")) > MAX_FOTO) return json({ error: "La foto pesa demasiado." }, 413);
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length > MAX_FOTO) return json({ error: "La foto pesa demasiado." }, 413);
  const mime = mimeDe(bytes);
  if (!mime) return json({ error: "Usa una foto JPG o PNG." }, 400);
  if (persona && !(await registrarAutorizacion(persona.email, "metasFoto"))) return json({ error: "No pudimos leer la foto. Intenta de nuevo." }, 500);
  const items = await leerFoto(bytes, mime);
  if (!items) return json({ error: "No pudimos leer la foto en este momento. Intenta en unos minutos." }, 502);
  if (!items.length) return json({ error: "No encontramos metas en la foto. Tómala con buena luz y que se vea toda la hoja." }, 422);
  return json({ items });
};
