// Al Peso por voz: recibe un audio corto y devuelve el texto para que la persona lo revise. El audio no se guarda.
// Es gratis con cuenta, con un tope al día. En vista previa no se puede entrar, así que se prueba sin cuenta.
import type { APIRoute } from "astro";
import { enVistaPrevia } from "../../../data/en-venta.ts";
import { contarVoz, hayAlPeso } from "../../../lib/alpeso/datos.ts";
import { hoyColombia } from "../../../lib/alpeso/movimientos.ts";
import { audioValido, MAX_AUDIO, transcribir } from "../../../lib/autoservicio/transcribir.ts";
import { json, personaDe } from "../../../lib/cuenta-peticion.ts";
import { hayBaseDeDatos, sql } from "../../../lib/db.ts";
import { contar } from "../../../lib/limite.ts";
import { usuarioId } from "../../../lib/progreso-db.ts";

export const prerender = false;
const TOPE_DIA = 20;

export const POST: APIRoute = async ({ locals, request, clientAddress }) => {
  const persona = await personaDe(locals).catch(() => undefined);
  if (!persona && !enVistaPrevia()) return json({ error: "Entra con tu cuenta para hablar." }, 401);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_AUDIO + 100_000) return json({ error: "El audio es muy largo. Graba uno más corto." }, 413);
  const audio = (await request.formData().catch(() => undefined))?.get("audio");
  if (!(audio instanceof File) || !audioValido(audio)) return json({ error: "No llegó el audio. Intenta de nuevo." }, 400);

  let quien = persona?.clerkUserId;
  if (!quien) { try { quien = clientAddress; } catch { quien = "sin-ip"; } }
  if ((await contar(`alpeso:voz:m:${quien}`, 60)) > 6) return json({ error: "Muchos audios seguidos. Espera un momento." }, 429);
  const db = persona && hayBaseDeDatos() ? sql() : undefined;
  const usados = db && (await hayAlPeso(db).catch(() => false))
    ? await contarVoz(db, await usuarioId(persona!), hoyColombia())
    : await contar(`alpeso:voz:d:${hoyColombia()}:${quien}`, 86400);
  if (usados > TOPE_DIA) return json({ error: `Ya usaste los ${TOPE_DIA} audios de hoy. Escribe o usa el micrófono de tu teclado.` }, 429);

  const texto = await transcribir(audio);
  if (!texto) return json({ error: "No pudimos escuchar el audio. Intenta de nuevo o escríbelo." }, 502);
  return json({ texto: texto.slice(0, 2000) });
};
