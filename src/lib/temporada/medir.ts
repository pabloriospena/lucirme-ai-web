// La salida al checkout y la compra confirmada. Solo llevan el producto y el valor, nunca nombres, mensajes ni fotos.
import { capturar } from "../medicion.ts";
import { PRODUCTOS } from "./catalogo.ts";
import { urlCobroTemporada } from "./cobro.ts";
import type { Pedido } from "./datos.ts";

const datos = (p: Pedido) => ({ producto: p.producto, proveedor: "wompi", moneda: "COP", valor: PRODUCTOS[p.producto].centavos / 100 });

/** La dirección de pago de Wompi, anotando que se abrió. */
export const irAPagar = async (p: Pedido, volver: string) => {
  const url = urlCobroTemporada(p, volver);
  if (url) await capturar("checkout_abierto", `compra_${p.id}`, datos(p), p.email);
  return url;
};

/** El correo solo sirve para marcar como internas las compras del equipo. No se envía a PostHog. */
export const medirPagoTemporada = async (r: { estado: string; pedido?: Pedido }) => {
  if (r.estado !== "aplicado" || !r.pedido) return;
  await capturar("compra_confirmada", `compra_${r.pedido.id}`, datos(r.pedido), r.pedido.email);
};
