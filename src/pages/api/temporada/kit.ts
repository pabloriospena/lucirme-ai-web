// Guarda los datos de una campaña y manda a pagar (POST), o escribe el kit de un pedido pagado (PUT).
import type { APIRoute } from "astro";
import { registrarAutorizacion } from "../../../lib/autorizaciones.ts";
import { json } from "../../../lib/cuenta-peticion.ts";
import { contar } from "../../../lib/limite.ts";
import { PRODUCTOS } from "../../../lib/temporada/catalogo.ts";
import { urlCobroTemporada } from "../../../lib/temporada/cobro.ts";
import { COOKIE_MIS, anotarKit, crearPedido, marcarPagado, pedidoMio, sumarMis, tomarGeneracion } from "../../../lib/temporada/datos.ts";
import { escribirKit, hayRedactor, MAX_GENERACIONES, validarCampana } from "../../../lib/temporada/kit.ts";
import { baseLista, estadoVenta, limpiar, sinCobroReal } from "../../../lib/temporada/servidor.ts";
import { esCorreo } from "../../../lib/temporada/tarjeta.ts";

export const prerender = false;

const P = "kit-campana";
const NO = "No pudimos guardarlo en este momento. Intenta en unos minutos.";

export const POST: APIRoute = async ({ request, cookies, url, clientAddress }) => {
  if (Number(request.headers.get("content-length")) > 30_000) return json({ error: "El texto es demasiado largo." }, 413);
  const form = await request.formData().catch(() => undefined);
  if (!form) return json({ error: NO }, 400);
  if (estadoVenta(P) !== "abierta") return json({ error: `Disponible del ${PRODUCTOS[P].desdeTexto} al ${PRODUCTOS[P].hastaTexto}.` }, 409);
  const campana = validarCampana(Object.fromEntries(["nombre", "cargo", "lugar", "movimiento", "historia", "propuestas", "publico", "tono"].map((n) => [n, form.get(n)])));
  if (typeof campana === "string") return json({ error: campana }, 400);
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!esCorreo(email)) return json({ error: "Escribe un correo válido." }, 400);
  if (form.get("acepta") !== "1") return json({ error: "Marca la casilla para continuar." }, 400);

  let quien = "anon";
  try { quien = clientAddress; } catch {}
  if ((await contar(`temporada:crear:${quien}`, 3600)) > 12) return json({ error: "Hiciste muchos intentos. Prueba en una hora." }, 429);

  const db = await baseLista();
  // Sin redactor no se cobra, porque el pago no entregaría nada.
  if (!db || !hayRedactor()) return json({ error: NO }, 503);
  await limpiar().catch((e) => console.warn("[temporada] limpieza", e));
  if (!(await registrarAutorizacion(email, "temporadaKit"))) return json({ error: NO }, 503);

  const { pedido, llave } = await crearPedido(db, { producto: P, email, datos: campana, fotos: 0 });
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

export const PUT: APIRoute = async ({ request, cookies }) => {
  const form = await request.formData().catch(() => undefined);
  const db = await baseLista();
  const p = db && form && (await pedidoMio(db, cookies.get(COOKIE_MIS)?.value, String(form.get("id") ?? "")));
  if (!db || !p || p.producto !== P || p.estado !== "pagado") return json({ error: "No encontramos un kit pagado en este navegador." }, 404);
  if (!hayRedactor()) return json({ error: NO }, 503);
  if (!(await tomarGeneracion(db, p.id, MAX_GENERACIONES))) return json({ error: "Ya usaste las versiones de este kit, o se está escribiendo una. Espera un minuto y actualiza." }, 409);
  const kit = await escribirKit(p.datos);
  // Un intento que falla no gasta versión.
  await anotarKit(db, p.id, kit);
  return kit ? json({ ok: true }) : json({ error: "No pudimos escribirlo ahora. Intenta en un minuto, no pierdes tu pago." }, 502);
};
