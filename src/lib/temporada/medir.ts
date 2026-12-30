// temporada_pago: la compra confirmada. Solo lleva el producto y el valor, nunca nombres, mensajes ni fotos.
import { capturar } from "../medicion.ts";
import { PRODUCTOS } from "./catalogo.ts";
import type { Pedido } from "./datos.ts";

/** El correo solo sirve para marcar como internas las compras del equipo. No se envía a PostHog. */
export const medirPagoTemporada = async (r: { estado: string; pedido?: Pedido }) => {
  if (r.estado !== "aplicado" || !r.pedido) return;
  await capturar("temporada_pago", `compra_${r.pedido.id}`, { producto: r.pedido.producto, valor: PRODUCTOS[r.pedido.producto].centavos / 100, moneda: "COP" }, r.pedido.email);
};
