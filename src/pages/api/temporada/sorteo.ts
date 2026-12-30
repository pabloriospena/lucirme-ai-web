// Guarda un amigo secreto, hace el sorteo y manda a pagar. El resultado no se ve hasta que está pagado.
import type { APIRoute } from "astro";
import { registrarAutorizacion } from "../../../lib/autorizaciones.ts";
import { json } from "../../../lib/cuenta-peticion.ts";
import { contar } from "../../../lib/limite.ts";
import { PRODUCTOS, esProducto, type Producto } from "../../../lib/temporada/catalogo.ts";
import { urlCobroTemporada } from "../../../lib/temporada/cobro.ts";
import { borrarPedido, COOKIE_MIS, crearPedido, marcarPagado, secreto, sumarAporte, sumarMis } from "../../../lib/temporada/datos.ts";
import { MAX_PERSONAS, sortear, validarGrupo } from "../../../lib/temporada/sorteo.ts";
import { baseLista, estadoVenta, limpiar, sinCobroReal } from "../../../lib/temporada/servidor.ts";
import { esCorreo } from "../../../lib/temporada/tarjeta.ts";

export const prerender = false;

const NO = "No pudimos hacer el sorteo en este momento. Intenta en unos minutos.";

export const POST: APIRoute = async ({ request, cookies, url, clientAddress }) => {
  if (Number(request.headers.get("content-length")) > 20_000) return json({ error: "La lista es demasiado larga." }, 413);
  const form = await request.formData().catch(() => undefined);
  if (!form) return json({ error: NO }, 400);
  const producto = form.get("producto");
  if (!esProducto(producto) || !(PRODUCTOS[producto] as Producto).sorteo) return json({ error: NO }, 400);
  if (estadoVenta(producto) !== "abierta") return json({ error: `Disponible del ${PRODUCTOS[producto].desdeTexto} al ${PRODUCTOS[producto].hastaTexto}.` }, 409);

  const g = validarGrupo(Object.fromEntries(["grupo", "de", "personas", "vetos", "presupuesto", "fecha"].map((n) => [n, form.get(n)])));
  if (typeof g === "string") return json({ error: g }, 400);
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!esCorreo(email)) return json({ error: "Escribe un correo válido." }, 400);
  if (form.get("acepta") !== "1") return json({ error: "Marca la casilla para continuar." }, 400);
  const da = sortear(g.nombres.length, g.vetos);
  if (!da) return json({ error: "Con esas parejas que no se regalan no sale el sorteo. Quita alguna." }, 400);

  let quien = "anon";
  try { quien = clientAddress; } catch {}
  if ((await contar(`temporada:crear:${quien}`, 3600)) > 12) return json({ error: "Hiciste muchos intentos. Prueba en una hora." }, 429);

  const db = await baseLista();
  if (!db) return json({ error: NO }, 503);
  await limpiar().catch((e) => console.warn("[temporada] limpieza", e));
  if (!(await registrarAutorizacion(email, "temporadaSorteo"))) return json({ error: NO }, 503);

  const { grupo, de, presupuesto, fecha, nombres } = g;
  const { pedido, llave } = await crearPedido(db, { producto, email, datos: { grupo, de, presupuesto, fecha }, fotos: 0 });
  try {
    const claves = nombres.map(() => secreto());
    for (const [i, nombre] of nombres.entries()) {
      await sumarAporte(db, pedido.id, claves[i], { orden: i, nombre, da: claves[da[i]], deseos: "" }, false, MAX_PERSONAS);
    }
  } catch (e) {
    console.error("[temporada] No se guardó el sorteo", e);
    await borrarPedido(db, pedido.id).catch(() => {});
    return json({ error: NO }, 502);
  }
  cookies.set(COOKIE_MIS, sumarMis(cookies.get(COOKIE_MIS)?.value, pedido.id, llave), {
    path: "/", httpOnly: true, sameSite: "lax", secure: url.protocol === "https:", maxAge: 60 * 60 * 24 * 400,
  });
  const listo = `${PRODUCTOS[producto].base}/listo`;
  if (sinCobroReal()) {
    await marcarPagado(db, pedido.id, `previa_${pedido.id}`, 0);
    return json({ ir: listo });
  }
  return json({ ir: urlCobroTemporada(pedido, new URL(listo, url.origin).href) ?? listo });
};
