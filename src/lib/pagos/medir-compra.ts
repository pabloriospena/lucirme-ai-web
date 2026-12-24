// compra_confirmada en PostHog, para lo que se abre con aplicarEvento (guías, herramientas, cursos, sesiones y
// Premium por Polar). Premium en pesos y Teams ya avisan por su lado. Nada de esto puede frenar la entrega:
// todo va dentro de try y sin correo en el evento.
import { createHash } from "node:crypto";
import { capturar, medicionActiva } from "../medicion.ts";
import type { EventoPago } from "./tipos.ts";

type Db = (partes: TemplateStringsArray, ...valores: unknown[]) => Promise<any[]>;

export const montoDe = (proveedor: string, cuerpo: any): { valor?: number; moneda?: string } => {
  const [bruto, divisor, moneda] =
    proveedor === "polar" ? [cuerpo?.data?.total_amount ?? cuerpo?.data?.amount, 100, cuerpo?.data?.currency ?? "usd"]
    : proveedor === "wompi" ? [cuerpo?.data?.transaction?.amount_in_cents, 100, cuerpo?.data?.transaction?.currency ?? "cop"]
    : [cuerpo?.data?.purchase?.price?.value, 1, cuerpo?.data?.purchase?.price?.currency_value];
  const valor = Number(bruto) / divisor;
  return { ...(Number.isFinite(valor) && { valor }), ...(moneda && { moneda: String(moneda).toUpperCase() }) };
};

/** Se llama antes de aplicar el aviso, para no contar dos veces uno repetido. */
export const compraRegistrada = async (db: Db, proveedor: string, evento: EventoPago, slug: string): Promise<boolean> => {
  if (!medicionActiva()) return true;
  try {
    const f = await db`select 1 from compras where proveedor = ${proveedor} and transaccion = ${evento.transaccion} and contenido_slug = ${slug} limit 1`;
    return f.length > 0;
  } catch {
    return false;
  }
};

export const medirCompra = async (
  db: Db,
  c: { proveedor: string; evento: EventoPago; slug: string; cuerpo: unknown; estado: string; yaEstaba: boolean; premium?: string },
) => {
  if (!medicionActiva() || c.evento.tipo !== "aprobada" || c.estado === "devuelta-antes") return;
  // Premium por Polar: cada cobro es una orden nueva aunque la suscripción sea la misma.
  if (c.premium === "repetido" || (c.yaEstaba && c.premium !== "pago-anotado")) return;
  try {
    const [u] = await db`select id from usuarios where lower(email) = ${c.evento.email.toLowerCase()}`;
    const id = (u?.id as string | undefined) ?? `compra_${createHash("sha256").update(`${c.proveedor}:${c.evento.transaccion}`).digest("hex").slice(0, 24)}`;
    const renovacion = (c.cuerpo as any)?.data?.billing_reason === "subscription_cycle";
    await capturar("compra_confirmada", id, {
      producto: c.slug, proveedor: c.proveedor, ...montoDe(c.proveedor, c.cuerpo),
      ...(renovacion && { renovacion: true }), ...(!u && { sin_cuenta: true }),
    }, c.evento.email);
  } catch (e) {
    console.warn("[medicion] No se pudo medir la compra", e);
  }
};
