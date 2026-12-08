// Polar firma cada aviso con Standard Webhooks: HMAC-SHA256 de "id.fecha.cuerpo".
// https://polar.sh/docs/integrate/webhooks/delivery (leído el 7 dic 2026).
// En una suscripción la compra se identifica con el id de la suscripción: cada cobro mantiene el acceso
// y solo subscription.revoked lo cierra. En un pago único la compra es la orden.
import { createHmac, timingSafeEqual } from "node:crypto";
import type { EventoPago, ProveedorPago } from "./tipos.ts";

const MARGEN_SEGUNDOS = 300;
const clave = () => (process.env.POLAR_WEBHOOK_SECRET || "").trim();

// Los secretos nuevos usan la parte en base64. Los anteriores al 8 sep 2026 usan el texto completo.
const llaves = (s: string) => [Buffer.from(s.replace(/^(polar_)?whsec_/, ""), "base64"), Buffer.from(s, "utf8")];

const iguales = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

export const polar: ProveedorPago = {
  id: "polar",
  nombre: "Polar",
  configurado: () => Boolean(clave()),
  autentico: (headers, cuerpo) => {
    const id = headers.get("webhook-id") ?? "";
    const fecha = headers.get("webhook-timestamp") ?? "";
    const firmas = (headers.get("webhook-signature") ?? "").split(" ").filter((f) => f.startsWith("v1,")).map((f) => f.slice(3));
    if (!clave() || !id || !firmas.length || !/^\d+$/.test(fecha)) return false;
    if (Math.abs(Date.now() / 1000 - Number(fecha)) > MARGEN_SEGUNDOS) return false;
    return llaves(clave()).some((llave) => {
      const esperada = createHmac("sha256", llave).update(`${id}.${fecha}.${cuerpo}`).digest("base64");
      return firmas.some((f) => iguales(f, esperada));
    });
  },
  leer: (cuerpo: any): EventoPago | null => {
    const d = cuerpo?.data;
    const suscripcion = String(d?.subscription_id ?? "");
    let tipo: EventoPago["tipo"] | null = null;
    let transaccion = "";
    if (cuerpo?.type === "order.paid") {
      tipo = "aprobada";
      transaccion = suscripcion || String(d?.id ?? "");
    } else if (cuerpo?.type === "order.refunded" && !suscripcion && d?.status === "refunded") {
      // Una devolución parcial no cierra el acceso. La de una suscripción la cierra subscription.revoked.
      tipo = "revertida";
      transaccion = String(d?.id ?? "");
    } else if (cuerpo?.type === "subscription.revoked") {
      tipo = "revertida";
      transaccion = String(d?.id ?? "");
    }
    const productoId = String(d?.product_id ?? d?.product?.id ?? "");
    const email = String(d?.customer?.email ?? "").trim().toLowerCase();
    return tipo && productoId && email && transaccion ? { tipo, email, transaccion, productoId } : null;
  },
};
