// Cobro en pesos con Wompi de los servicios que funcionan solos. El monto va fijo aquí y no sale de la petición.
// La referencia sv_<servicio>_<uno|mes>_<usuario>_<resultado o 0>_<azar> dice qué abre el pago.
// El pago se aplica con el aviso de Wompi y también al volver del checkout, preguntándole a Wompi por la transacción.
import { createHash, randomBytes } from "node:crypto";
import type { Db } from "../cuenta-datos.ts";
import { capturar } from "../medicion.ts";

export type TipoPago = "uno" | "mes";
/** Precios en centavos de peso. Propuesta suelta 32.000 aprobada el 23 dic 2026. El mes está propuesto, sin aprobar. */
export const PRECIOS_SERVICIO: Record<string, Partial<Record<TipoPago, number>>> = {
  propuesta: { uno: 3_200_000, mes: 4_900_000 },
  // Comparativo de cotizaciones de proveedores a 40.000 COP, aprobado el 23 dic 2026. Sin plan del mes.
  comparativo: { uno: 4_000_000 },
  // Arriendo al Día a 19.900 COP por contrato, aprobado el 24 dic 2026. Sin plan del mes.
  arriendo: { uno: 1_990_000 },
  // Al Peso: un mes de alertas del banco a 19.900 COP, publicado el 29 dic 2026. Sin renovación automática.
  alpeso: { mes: 1_990_000 },
};
/** Contratos de Arriendo al Día que cada cuenta abre gratis, en total (pedido el 25 dic 2026). */
export const GRATIS_ARRIENDO = 3;

const env = (n: string) => (process.env[n] || "").trim();
const REFERENCIA = /^sv_([a-z]+)_(uno|mes)_([0-9a-f]{32})_([0-9a-f]{32}|0)_[0-9a-f]{8}$/;
const conGuiones = (h: string) => `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;

export const esReferenciaServicio = (referencia: string) => REFERENCIA.test(referencia);

export const hayCobroServicio = () => Boolean(env("WOMPI_LLAVE_PUBLICA") && env("WOMPI_SECRETO_INTEGRIDAD"));

export const urlCobroServicio = (p: { servicio: string; tipo: TipoPago; usuarioId: string; resultadoId?: string; email: string; volver: string }): string | null => {
  const centavos = PRECIOS_SERVICIO[p.servicio]?.[p.tipo];
  if (!centavos || !hayCobroServicio()) return null;
  const resultado = /^[0-9a-f-]{36}$/.test(p.resultadoId ?? "") ? p.resultadoId!.replaceAll("-", "") : "0";
  const referencia = `sv_${p.servicio}_${p.tipo}_${p.usuarioId.replaceAll("-", "")}_${resultado}_${randomBytes(4).toString("hex")}`;
  if (!REFERENCIA.test(referencia)) return null;
  const monto = String(centavos);
  const firma = createHash("sha256").update(`${referencia}${monto}COP${env("WOMPI_SECRETO_INTEGRIDAD")}`).digest("hex");
  const u = new URL("https://checkout.wompi.co/p/");
  u.searchParams.set("public-key", env("WOMPI_LLAVE_PUBLICA"));
  u.searchParams.set("currency", "COP");
  u.searchParams.set("amount-in-cents", monto);
  u.searchParams.set("reference", referencia);
  u.searchParams.set("signature:integrity", firma);
  u.searchParams.set("redirect-url", p.volver);
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)) u.searchParams.set("customer-data:email", p.email);
  return u.href;
};

/** La salida al checkout, para saber cuántos llegan a Wompi y cuántos terminan pagando. */
export const medirSalida = (servicio: string, tipo: TipoPago, usuarioId: string, email: string) =>
  capturar("checkout_abierto", usuarioId, { producto: servicio, tipo, proveedor: "wompi", moneda: "COP", valor: (PRECIOS_SERVICIO[servicio]?.[tipo] ?? 0) / 100 }, email);

export interface PagoAplicado {
  estado: "aplicado" | "repetido" | "sin-aprobar" | "monto-distinto" | "ajena" | "sin-usuario" | "revertido";
  usuarioId?: string;
  resultadoId?: string;
}

/** Aplica una transacción ya autenticada (aviso firmado o respuesta de la API de Wompi). Cada una cuenta una sola vez. */
export const aplicarPagoServicio = async (db: Db, t: any): Promise<PagoAplicado> => {
  const m = REFERENCIA.exec(String(t?.reference ?? ""));
  const transaccion = String(t?.id ?? "");
  if (!m || !transaccion) return { estado: "ajena" };
  const [, servicio, tipo, u, r] = m;
  const usuarioId = conGuiones(u);
  const resultadoId = r === "0" ? undefined : conGuiones(r);
  const base = { usuarioId, resultadoId };

  if (t?.status === "VOIDED") {
    const [pago] = await db`update servicio_pagos set estado = 'revertida' where transaccion = ${transaccion} returning tipo, usado_en`;
    if (pago?.usado_en) await db`update servicio_resultados set desbloqueado_por = null, desbloqueado_at = null where id = ${pago.usado_en} and desbloqueado_por = 'pago'`;
    return { estado: "revertido", ...base };
  }
  if (t?.status !== "APPROVED") return { estado: "sin-aprobar", ...base };
  const centavos = PRECIOS_SERVICIO[servicio]?.[tipo as TipoPago];
  if (!centavos || t?.currency !== "COP" || Number(t?.amount_in_cents) !== centavos) return { estado: "monto-distinto", ...base };
  if (!(await db`select 1 from usuarios where id = ${usuarioId}`).length) return { estado: "sin-usuario" };

  const nuevo = await db`
    insert into servicio_pagos (transaccion, usuario_id, servicio, tipo, centavos, hasta)
    values (${transaccion}, ${usuarioId}, ${servicio}, ${tipo}, ${centavos},
      case when ${tipo} = 'mes' then greatest(now(), coalesce((select max(hasta) from servicio_pagos
        where usuario_id = ${usuarioId} and servicio = ${servicio} and estado = 'aprobada'), now())) + interval '1 month' end)
    on conflict (transaccion) do nothing returning transaccion`;
  if (!nuevo.length) return { estado: "repetido", ...base };
  // Aquí llega una sola vez por transacción, venga del aviso o del regreso del checkout.
  await capturar("compra_confirmada", usuarioId, { producto: servicio, tipo, proveedor: "wompi", moneda: "COP", valor: centavos / 100 }, String(t?.customer_email ?? ""));

  if (resultadoId) {
    const medio = tipo === "mes" ? "plan" : "pago";
    const abierto = await db`update servicio_resultados set desbloqueado_por = ${medio}, desbloqueado_at = now()
      where id = ${resultadoId} and usuario_id = ${usuarioId} and servicio = ${servicio} and desbloqueado_por is null returning id`;
    // Si ya estaba abierto, el pago suelto queda como saldo para el siguiente.
    if (abierto.length && tipo === "uno") await db`update servicio_pagos set usado_en = ${resultadoId} where transaccion = ${transaccion}`;
  }
  return { estado: "aplicado", ...base };
};

/** Pregunta a Wompi por una transacción al volver del checkout, por si el aviso no ha llegado. */
export const verificarPagoServicio = async (db: Db, transaccion: string, pedir: typeof fetch = fetch): Promise<PagoAplicado> => {
  const llave = env("WOMPI_LLAVE_PUBLICA");
  if (!llave || !/^[A-Za-z0-9-]{4,80}$/.test(transaccion)) return { estado: "ajena" };
  const base = llave.startsWith("pub_prod_") ? "https://production.wompi.co" : "https://sandbox.wompi.co";
  const r = await pedir(`${base}/v1/transactions/${transaccion}`, { signal: AbortSignal.timeout(10_000) });
  if (!r.ok) return { estado: "sin-aprobar" };
  return aplicarPagoServicio(db, ((await r.json()) as any)?.data);
};
