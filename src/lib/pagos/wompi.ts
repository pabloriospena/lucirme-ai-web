// Wompi firma cada aviso con SHA256 de los campos que diga signature.properties, la fecha y el secreto de eventos.
// https://docs.wompi.co/docs/colombia/eventos/ (leído el 7 dic 2026).
// Wompi no tiene ids de producto: el slug viaja dentro de la referencia que firmamos al cobrar.
import { createHash, timingSafeEqual } from "node:crypto";
import type { EventoPago, ProveedorPago } from "./tipos.ts";

const clave = () => (process.env.WOMPI_SECRETO_EVENTOS || "").trim();

export const referenciaDe = (slug: string, azar: string) => `lrm_${slug}_${azar}`;
const slugDe = (referencia: string) => /^lrm_([a-z0-9-]+)_[a-z0-9]+$/.exec(referencia)?.[1] ?? "";

export const wompi: ProveedorPago = {
  id: "wompi",
  nombre: "Wompi",
  configurado: () => Boolean(clave()),
  autentico: (headers, cuerpo) => {
    let aviso: any;
    try { aviso = JSON.parse(cuerpo); } catch { return false; }
    const campos: unknown = aviso?.signature?.properties;
    const recibida = String(headers.get("x-event-checksum") || aviso?.signature?.checksum || "").toLowerCase();
    if (!clave() || !Array.isArray(campos) || !campos.length || aviso?.timestamp === undefined) return false;
    const valores = campos.map((ruta) => String(ruta).split(".").reduce((o: any, k) => o?.[k], aviso.data));
    if (valores.some((v) => v === undefined || v === null)) return false;
    const esperada = createHash("sha256").update(`${valores.join("")}${aviso.timestamp}${clave()}`).digest("hex");
    const a = Buffer.from(recibida);
    const b = Buffer.from(esperada);
    return a.length === b.length && timingSafeEqual(a, b);
  },
  leer: (cuerpo: any): EventoPago | null => {
    if (cuerpo?.event !== "transaction.updated") return null;
    const t = cuerpo?.data?.transaction;
    const tipo = t?.status === "APPROVED" ? "aprobada" : t?.status === "VOIDED" ? "revertida" : null;
    const productoId = slugDe(String(t?.reference ?? ""));
    const email = String(t?.customer_email ?? "").trim().toLowerCase();
    const transaccion = String(t?.id ?? "");
    const referencia = String(t?.reference ?? "");
    const monto = Number(t?.amount_in_cents);
    return tipo && productoId && email && transaccion
      ? { tipo, email, transaccion, productoId, referencia, montoCentavos: Number.isInteger(monto) ? monto : undefined }
      : null;
  },
};
