// Cobro de los productos de temporada, en pesos con Wompi y con las mismas llaves de Metas. Un solo pago.
// La referencia tp_<pedido>_<azar> dice qué abre el pago. El monto sale del catálogo, no de la petición.
import { createHash, randomBytes } from "node:crypto";
import type { Db } from "../cuenta-datos.ts";
import { PRODUCTOS } from "./catalogo.ts";
import { marcarPagado, marcarRevertido, pedidoPorId, type Pedido } from "./datos.ts";

const env = (n: string) => (process.env[n] || "").trim();
const REFERENCIA = /^tp_([0-9a-f]{32})_([0-9a-f]{8})$/;
const conGuiones = (h: string) => `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
/** El enlace de pago vence antes de que se borre lo que quedó sin pagar. */
const VENCE_MS = 24 * 3600_000;

export const esReferenciaTemporada = (r: string) => REFERENCIA.test(r);
export const hayCobroTemporada = () => Boolean(env("WOMPI_LLAVE_PUBLICA") && env("WOMPI_SECRETO_INTEGRIDAD"));

export const urlCobroTemporada = (p: Pick<Pedido, "id" | "producto" | "email">, volver: string, ahora = Date.now()) => {
  if (!hayCobroTemporada()) return null;
  const referencia = `tp_${p.id.replaceAll("-", "")}_${randomBytes(4).toString("hex")}`;
  if (!REFERENCIA.test(referencia)) return null;
  const monto = String(PRODUCTOS[p.producto].centavos);
  const vence = new Date(ahora + VENCE_MS).toISOString();
  const firma = createHash("sha256").update(`${referencia}${monto}COP${vence}${env("WOMPI_SECRETO_INTEGRIDAD")}`).digest("hex");
  const u = new URL("https://checkout.wompi.co/p/");
  u.searchParams.set("public-key", env("WOMPI_LLAVE_PUBLICA"));
  u.searchParams.set("currency", "COP");
  u.searchParams.set("amount-in-cents", monto);
  u.searchParams.set("reference", referencia);
  u.searchParams.set("signature:integrity", firma);
  u.searchParams.set("expiration-time", vence);
  u.searchParams.set("redirect-url", volver);
  if (p.email) u.searchParams.set("customer-data:email", p.email);
  return u.href;
};

export type EstadoPago = "aplicado" | "repetido" | "sin-aprobar" | "monto-distinto" | "ajena" | "sin-pedido" | "revertido";

/** Aplica una transacción ya autenticada (aviso firmado o respuesta de la API de Wompi). Cada una cuenta una vez. */
export const aplicarPagoTemporada = async (db: Db, t: any): Promise<{ estado: EstadoPago; pedido?: Pedido }> => {
  const m = REFERENCIA.exec(String(t?.reference ?? ""));
  const transaccion = String(t?.id ?? "");
  if (!m || !transaccion) return { estado: "ajena" };
  const pedido = await pedidoPorId(db, conGuiones(m[1]));
  if (!pedido) return { estado: "sin-pedido" };
  if (t?.status === "VOIDED") {
    await marcarRevertido(db, transaccion);
    return { estado: "revertido", pedido };
  }
  if (t?.status !== "APPROVED") return { estado: "sin-aprobar", pedido };
  const centavos = PRODUCTOS[pedido.producto].centavos;
  if (t?.currency !== "COP" || Number(t?.amount_in_cents) !== centavos) return { estado: "monto-distinto", pedido };
  const nuevo = await marcarPagado(db, pedido.id, transaccion, centavos);
  return { estado: nuevo ? "aplicado" : "repetido", pedido };
};

/** Pregunta a Wompi por una transacción al volver del checkout, por si el aviso no ha llegado. */
export const verificarPagoTemporada = async (db: Db, transaccion: string, pedir: typeof fetch = fetch) => {
  const llave = env("WOMPI_LLAVE_PUBLICA");
  if (!llave || !/^[A-Za-z0-9-]{4,80}$/.test(transaccion)) return { estado: "ajena" as EstadoPago };
  const base = llave.startsWith("pub_prod_") ? "https://production.wompi.co" : "https://sandbox.wompi.co";
  const r = await pedir(`${base}/v1/transactions/${transaccion}`, { signal: AbortSignal.timeout(10_000) });
  if (!r.ok) return { estado: "sin-aprobar" as EstadoPago };
  return aplicarPagoTemporada(db, ((await r.json()) as any)?.data);
};
