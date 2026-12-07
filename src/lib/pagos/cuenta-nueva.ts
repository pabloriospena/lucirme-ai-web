// Se llama al crear la fila de una persona. Si la base de pagos falla, la cuenta igual queda creada.
import { aplicarComprasPendientes } from "./accesos.ts";

export const comprasDeCuentaNueva = async (db: Parameters<typeof aplicarComprasPendientes>[0], usuario: string, email: string) => {
  try {
    await aplicarComprasPendientes(db, usuario, email);
  } catch (e) {
    console.error("[pagos] No se aplicaron las compras pendientes", e);
  }
};
