// Guarda las cifras de una nómina y manda a pagar el informe. No pide nombres de personas.
import type { APIRoute } from "astro";
import { registrarAutorizacion } from "../../../lib/autorizaciones.ts";
import { json } from "../../../lib/cuenta-peticion.ts";
import { contar } from "../../../lib/limite.ts";
import { PRODUCTOS } from "../../../lib/temporada/catalogo.ts";
import { urlCobroTemporada } from "../../../lib/temporada/cobro.ts";
import { COOKIE_MIS, crearPedido, marcarPagado, sumarMis } from "../../../lib/temporada/datos.ts";
import { validarNomina } from "../../../lib/temporada/nomina.ts";
import { baseLista, estadoVenta, limpiar, sinCobroReal } from "../../../lib/temporada/servidor.ts";
import { esCorreo } from "../../../lib/temporada/tarjeta.ts";

export const prerender = false;

const P = "nomina-2027";
const NO = "No pudimos guardarlo en este momento. Intenta en unos minutos.";

export const POST: APIRoute = async ({ request, cookies, url, clientAddress }) => {
  if (Number(request.headers.get("content-length")) > 20_000) return json({ error: "El envío es demasiado grande." }, 413);
  const form = await request.formData().catch(() => undefined);
  if (!form) return json({ error: NO }, 400);
  if (estadoVenta(P) !== "abierta") return json({ error: `Disponible del ${PRODUCTOS[P].desdeTexto} al ${PRODUCTOS[P].hastaTexto}.` }, 409);
  let datos: unknown;
  try { datos = JSON.parse(String(form.get("datos") ?? "")); } catch {}
  const nomina = validarNomina(datos);
  if (typeof nomina === "string") return json({ error: nomina }, 400);
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!esCorreo(email)) return json({ error: "Escribe un correo válido." }, 400);
  if (form.get("acepta") !== "1") return json({ error: "Marca la casilla para continuar." }, 400);

  let quien = "anon";
  try { quien = clientAddress; } catch {}
  if ((await contar(`temporada:crear:${quien}`, 3600)) > 12) return json({ error: "Hiciste muchos intentos. Prueba en una hora." }, 429);

  const db = await baseLista();
  if (!db) return json({ error: NO }, 503);
  await limpiar().catch((e) => console.warn("[temporada] limpieza", e));
  if (!(await registrarAutorizacion(email, "temporadaNomina"))) return json({ error: NO }, 503);

  const { pedido, llave } = await crearPedido(db, { producto: P, email, datos: nomina, fotos: 0 });
  cookies.set(COOKIE_MIS, sumarMis(cookies.get(COOKIE_MIS)?.value, pedido.id, llave), {
    path: "/", httpOnly: true, sameSite: "lax", secure: url.protocol === "https:", maxAge: 60 * 60 * 24 * 400,
  });
  const listo = `${PRODUCTOS[P].base}/listo`;
  if (sinCobroReal()) {
    await marcarPagado(db, pedido.id, `previa_${pedido.id}`, 0);
    return json({ ir: listo });
  }
  return json({ ir: urlCobroTemporada(pedido, new URL(listo, url.origin).href) ?? listo });
};
