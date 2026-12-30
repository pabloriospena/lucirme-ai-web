// Suma el mensaje de otra persona de la familia a una tarjeta. Se entra con el enlace de invitación.
import type { APIRoute } from "astro";
import { AUTORIZACION_VERSION } from "../../../data/autorizacion.ts";
import { json } from "../../../lib/cuenta-peticion.ts";
import { contar } from "../../../lib/limite.ts";
import { MAX_APORTES, MAX_FOTO, PRODUCTOS } from "../../../lib/temporada/catalogo.ts";
import { pedidoPorInvitacion, quitarAporte, secreto, sumarAporte } from "../../../lib/temporada/datos.ts";
import { esJpeg, guardarFoto, hayFotos } from "../../../lib/temporada/fotos.ts";
import { aportesAbiertos, baseLista } from "../../../lib/temporada/servidor.ts";
import { corto } from "../../../lib/temporada/tarjeta.ts";

export const prerender = false;

const NO = "No pudimos sumar tu mensaje. Intenta en unos minutos.";

export const POST: APIRoute = async ({ request, clientAddress }) => {
  if (Number(request.headers.get("content-length")) > MAX_FOTO + 100_000) return json({ error: "La foto pesa demasiado." }, 413);
  const form = await request.formData().catch(() => undefined);
  if (!form) return json({ error: NO }, 400);
  const nombre = corto(form.get("nombre"), 40);
  const mensaje = corto(form.get("mensaje"), 500);
  if (!nombre) return json({ error: "Escribe tu nombre." }, 400);
  if (!mensaje) return json({ error: "Escribe un mensaje." }, 400);
  if (form.get("acepta") !== "1") return json({ error: "Marca la casilla para continuar." }, 400);
  let bytes: Uint8Array | undefined;
  const archivo = form.get("foto");
  if (archivo && typeof archivo !== "string") {
    if (archivo.size > MAX_FOTO) return json({ error: "La foto pesa demasiado." }, 413);
    bytes = new Uint8Array(await archivo.arrayBuffer());
    if (!esJpeg(bytes)) return json({ error: "No pudimos leer la foto. Prueba con otra." }, 400);
  }

  let quien = "anon";
  try { quien = clientAddress; } catch {}
  if ((await contar(`temporada:aporte:${quien}`, 3600)) > 30) return json({ error: "Hiciste muchos intentos. Prueba en una hora." }, 429);

  const db = await baseLista();
  if (!db || (bytes && !hayFotos())) return json({ error: NO }, 503);
  const p = await pedidoPorInvitacion(db, String(form.get("invita") ?? ""));
  if (!p || !PRODUCTOS[p.producto].familia || !aportesAbiertos(p)) return json({ error: "Esta tarjeta ya no recibe mensajes." }, 404);

  const clave = secreto();
  if (!(await sumarAporte(db, p.id, clave, { nombre, mensaje, acepta: AUTORIZACION_VERSION }, Boolean(bytes), MAX_APORTES))) {
    return json({ error: `Esta tarjeta ya tiene ${MAX_APORTES} mensajes.` }, 409);
  }
  if (bytes) {
    try { await guardarFoto(p.id, `a-${clave}`, bytes); } catch (e) {
      console.error("[temporada] No se guardó la foto del mensaje", e);
      await quitarAporte(db, p.id, clave).catch(() => {});
      return json({ error: NO }, 502);
    }
  }
  return json({ ok: true });
};
