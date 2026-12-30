// Lo que necesita una pantalla de entrega: verifica el pago al volver de Wompi (?id=) y trae lo de este navegador.
import type { ClaveProducto } from "./catalogo.ts";
import { verificarPagoTemporada } from "./cobro.ts";
import { COOKIE_MIS, misPedidos, type Pedido } from "./datos.ts";
import { medirPagoTemporada } from "./medir.ts";
import { baseLista } from "./servidor.ts";

export const cargarEntrega = async (producto: ClaveProducto, url: URL, cookie: string | undefined) => {
  const db = await baseLista();
  if (!db) return { pedidos: [] as Pedido[], pendiente: false };
  const transaccion = url.searchParams.get("id");
  let pendiente = false;
  if (transaccion) {
    const r = await verificarPagoTemporada(db, transaccion).catch(() => undefined);
    if (r && "pedido" in r) await medirPagoTemporada(r);
    pendiente = r?.estado === "sin-aprobar";
  }
  return { pedidos: await misPedidos(db, cookie, producto), pendiente };
};

export { COOKIE_MIS };
