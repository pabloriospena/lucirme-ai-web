// Guarda un regalo con sus fotos y manda a pagarlo. Sin cuenta: la llave para volver a verlo queda en una cookie.
// En la vista previa, sin llaves de Wompi, queda pagado sin cobrar.
import type { APIRoute } from "astro";
import { registrarAutorizacion } from "../../../lib/autorizaciones.ts";
import { json } from "../../../lib/cuenta-peticion.ts";
import { contar } from "../../../lib/limite.ts";
import { MAX_ENVIO, MAX_FOTO, MAX_FOTOS, PRODUCTOS, esProducto } from "../../../lib/temporada/catalogo.ts";
import { urlCobroTemporada } from "../../../lib/temporada/cobro.ts";
import { borrarPedido, COOKIE_MIS, crearPedido, marcarPagado, secreto, sumarMis } from "../../../lib/temporada/datos.ts";
import { esJpeg, guardarFoto, hayFotos } from "../../../lib/temporada/fotos.ts";
import { baseLista, estadoVenta, limpiar, sinCobroReal } from "../../../lib/temporada/servidor.ts";
import { esCorreo, validarTarjeta } from "../../../lib/temporada/tarjeta.ts";

export const prerender = false;

const NO = "No pudimos guardarlo en este momento. Intenta en unos minutos.";

export const POST: APIRoute = async ({ request, cookies, url, clientAddress }) => {
  if (Number(request.headers.get("content-length")) > MAX_ENVIO + 100_000) return json({ error: "Las fotos pesan demasiado. Quita una y vuelve a intentar." }, 413);
  const form = await request.formData().catch(() => undefined);
  if (!form) return json({ error: "No llegó el formulario. Intenta de nuevo." }, 400);
  const producto = form.get("producto");
  if (!esProducto(producto)) return json({ error: NO }, 400);
  if (estadoVenta(producto) !== "abierta") return json({ error: `Se vende del ${PRODUCTOS[producto].desdeTexto} al ${PRODUCTOS[producto].hastaTexto}.` }, 409);

  let datos: unknown;
  try { datos = JSON.parse(String(form.get("datos") ?? "")); } catch {}
  const tarjeta = validarTarjeta(datos);
  if (typeof tarjeta === "string") return json({ error: tarjeta }, 400);
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!esCorreo(email)) return json({ error: "Escribe un correo válido." }, 400);
  if (form.get("acepta") !== "1") return json({ error: "Marca la casilla para continuar." }, 400);

  const archivos = form.getAll("foto").filter((x): x is File => typeof x !== "string");
  if (archivos.length > MAX_FOTOS) return json({ error: `Máximo ${MAX_FOTOS} fotos.` }, 400);
  const fotos: Uint8Array[] = [];
  for (const a of archivos) {
    if (a.size > MAX_FOTO) return json({ error: "Una foto pesa demasiado. Cámbiala y vuelve a intentar." }, 413);
    const bytes = new Uint8Array(await a.arrayBuffer());
    if (!esJpeg(bytes)) return json({ error: "No pudimos leer una de las fotos. Cámbiala y vuelve a intentar." }, 400);
    fotos.push(bytes);
  }

  let quien = "anon";
  try { quien = clientAddress; } catch {}
  if ((await contar(`temporada:crear:${quien}`, 3600)) > 12) return json({ error: "Hiciste muchos intentos. Prueba en una hora." }, 429);

  const db = await baseLista();
  if (!db || (fotos.length && !hayFotos())) return json({ error: NO }, 503);
  await limpiar().catch((e) => console.warn("[temporada] limpieza", e));
  const familia = Boolean(PRODUCTOS[producto].familia);
  if (!(await registrarAutorizacion(email, familia ? "temporadaFamilia" : "temporadaRegalo"))) return json({ error: NO }, 503);

  const { pedido, llave } = await crearPedido(db, { producto, email, datos: familia ? { ...tarjeta, invita: secreto() } : tarjeta, fotos: fotos.length });
  try {
    for (const [i, f] of fotos.entries()) await guardarFoto(pedido.id, String(i), f);
  } catch (e) {
    console.error("[temporada] No se guardaron las fotos", e);
    await borrarPedido(db, pedido.id).catch(() => {});
    return json({ error: NO }, 502);
  }
  cookies.set(COOKIE_MIS, sumarMis(cookies.get(COOKIE_MIS)?.value, pedido.id, llave), {
    path: "/", httpOnly: true, sameSite: "lax", secure: url.protocol === "https:", maxAge: 60 * 60 * 24 * 400,
  });

  const listo = `${PRODUCTOS[producto].base}/listo`;
  // La tarjeta de familia se paga después, cuando ya sumaron los demás.
  if (familia) return json({ ir: listo });
  if (sinCobroReal()) {
    await marcarPagado(db, pedido.id, `previa_${pedido.id}`, 0);
    return json({ ir: listo });
  }
  const pago = urlCobroTemporada(pedido, new URL(listo, url.origin).href);
  // Guardado queda: en la pantalla siguiente puede volver a intentar el pago.
  return json({ ir: pago ?? listo });
};
