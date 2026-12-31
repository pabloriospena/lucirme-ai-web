// metas_pago: la compra confirmada de un plan. Solo el servidor la sabe, por el aviso de Wompi o de Polar y al volver
// del checkout de Wompi. Cada transacción se aplica una sola vez, así que se cuenta una sola vez.
import { createHash } from "node:crypto";
import { capturar } from "../medicion.ts";
import { CON_PUNTOS, PLANES, centavosConCodigo, type ClavePlan } from "./catalogo.ts";
import type { PagoMetas } from "./cobro.ts";

export type Proveedor = "wompi" | "polar";

/** El valor es el precio de lista del plan, sin impuestos que sume el proveedor. */
export const datosPagoMetas = (plan: ClavePlan, regalo: boolean, proveedor: Proveedor, mitad = false, codigo = false) => ({
  plan, regalo, proveedor,
  moneda: proveedor === "polar" ? "USD" : "COP",
  valor: proveedor === "polar" ? PLANES[plan].usd : (mitad ? CON_PUNTOS.centavosMitad : codigo ? centavosConCodigo(plan) : PLANES[plan].centavos) / 100,
  ...(mitad && { con_puntos: true }),
  ...(codigo && { con_codigo: true }),
});

/** El correo solo sirve para marcar como internas las compras del equipo. No se envía a PostHog. */
export const medirPagoMetas = async (r: PagoMetas, proveedor: Proveedor, transaccion: string, correo?: string) => {
  if (r.estado !== "aplicado" || !r.plan) return;
  const id = r.usuarioId ?? `compra_${createHash("sha256").update(`${proveedor}:${transaccion}`).digest("hex").slice(0, 24)}`;
  await capturar("metas_pago", id, { ...datosPagoMetas(r.plan, Boolean(r.regalo), proveedor, r.mitad, r.codigo), ...(!r.usuarioId && { sin_cuenta: true }) }, correo);
};

/** El pago que Wompi rechazó o que falló. El que sigue pendiente no se cuenta. */
export const medirPagoRechazado = async (r: PagoMetas, estado: string, correo?: string) => {
  if (r.estado !== "sin-aprobar" || !r.plan || !r.usuarioId || (estado !== "DECLINED" && estado !== "ERROR")) return;
  await capturar("metas_pago_rechazado", r.usuarioId, { plan: r.plan, regalo: Boolean(r.regalo), proveedor: "wompi", estado }, correo);
};
