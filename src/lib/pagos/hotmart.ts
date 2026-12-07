// Hotmart avisa cada compra con la clave secreta en la cabecera X-HOTMART-HOTTOK.
// Los nombres de los eventos salen de su documentación y se confirman con la primera compra.
import { timingSafeEqual } from "node:crypto";
import type { ProveedorPago } from "./tipos.ts";

const APROBADOS = ["PURCHASE_APPROVED", "PURCHASE_COMPLETE"];
const REVERTIDOS = ["PURCHASE_REFUNDED", "PURCHASE_CHARGEBACK", "PURCHASE_CANCELED"];
const clave = () => (process.env.HOTMART_HOTTOK || "").trim();

export const hotmart: ProveedorPago = {
  id: "hotmart",
  nombre: "Hotmart",
  configurado: () => Boolean(clave()),
  autentico: (headers) => {
    const a = Buffer.from(headers.get("x-hotmart-hottok") ?? "");
    const b = Buffer.from(clave());
    return b.length > 0 && a.length === b.length && timingSafeEqual(a, b);
  },
  leer: (cuerpo: any) => {
    const evento = String(cuerpo?.event ?? "");
    const tipo = APROBADOS.includes(evento) ? "aprobada" : REVERTIDOS.includes(evento) ? "revertida" : null;
    const productoId = String(cuerpo?.data?.product?.id ?? "");
    const email = String(cuerpo?.data?.buyer?.email ?? "").trim().toLowerCase();
    const transaccion = String(cuerpo?.data?.purchase?.transaction ?? "");
    return tipo && productoId && email && transaccion ? { tipo, email, transaccion, productoId } : null;
  },
};
