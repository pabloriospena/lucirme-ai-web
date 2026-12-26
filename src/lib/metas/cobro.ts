// Cobro en pesos con Wompi de los planes de Metas y propósitos. Un solo pago, sin renovación.
// El monto va fijo en catalogo.ts y no sale de la petición. La referencia mt_<plan>_<yo|regalo>_<usuario>_<azar> dice
// qué abre el pago, y se aplica con el aviso de Wompi y también al volver del checkout.
import { createHash, randomBytes } from "node:crypto";
import type { Db } from "../cuenta-datos.ts";
import { PLANES, esPlan, type ClavePlan } from "./catalogo.ts";

const env = (n: string) => (process.env[n] || "").trim();
const REFERENCIA = /^mt_(personal|pareja|familia)_(yo|regalo)_([0-9a-f]{32})_[0-9a-f]{8}$/;
const conGuiones = (h: string) => `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;

export const esReferenciaMetas = (referencia: string) => REFERENCIA.test(referencia);
export const hayCobroMetas = () => Boolean(env("WOMPI_LLAVE_PUBLICA") && env("WOMPI_SECRETO_INTEGRIDAD"));

export const urlCobroMetas = (p: { plan: string; regalo: boolean; usuarioId: string; email: string; volver: string }): string | null => {
  if (!esPlan(p.plan) || !hayCobroMetas()) return null;
  const referencia = `mt_${p.plan}_${p.regalo ? "regalo" : "yo"}_${p.usuarioId.replaceAll("-", "")}_${randomBytes(4).toString("hex")}`;
  if (!REFERENCIA.test(referencia)) return null;
  const monto = String(PLANES[p.plan].centavos);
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

const ABC = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const nuevoCodigo = () => {
  const parte = () => Array.from(randomBytes(4), (b) => ABC[b % ABC.length]).join("");
  return `M27 ${parte()} ${parte()}`;
};

export interface PagoMetas {
  estado: "aplicado" | "repetido" | "sin-aprobar" | "monto-distinto" | "ajena" | "sin-usuario" | "revertido";
  usuarioId?: string;
  plan?: ClavePlan;
  regalo?: boolean;
}

/** Aplica una transacción ya autenticada (aviso firmado o respuesta de la API de Wompi). Cada una cuenta una sola vez. */
export const aplicarPagoMetas = async (db: Db, t: any): Promise<PagoMetas> => {
  const m = REFERENCIA.exec(String(t?.reference ?? ""));
  const transaccion = String(t?.id ?? "");
  if (!m || !transaccion) return { estado: "ajena" };
  const plan = m[1] as ClavePlan;
  const regalo = m[2] === "regalo";
  const usuarioId = conGuiones(m[3]);
  const base = { usuarioId, plan, regalo };

  if (t?.status === "VOIDED") {
    await db`update metas_pases set estado = 'revertida' where transaccion = ${transaccion}`;
    return { estado: "revertido", ...base };
  }
  if (t?.status !== "APPROVED") return { estado: "sin-aprobar", ...base };
  if (t?.currency !== "COP" || Number(t?.amount_in_cents) !== PLANES[plan].centavos) return { estado: "monto-distinto", ...base };
  if (!(await db`select 1 from usuarios where id = ${usuarioId}`).length) return { estado: "sin-usuario" };

  const correo = String(t?.customer_email ?? "").trim().toLowerCase();
  const nuevo = await db`insert into metas_pases (transaccion, comprador_id, comprador_email, plan, centavos, codigo, regalo)
    values (${transaccion}, ${usuarioId}, ${correo}, ${plan}, ${PLANES[plan].centavos}, ${nuevoCodigo()}, ${regalo})
    on conflict (transaccion) do nothing returning id`;

  // Lo comprado para uno mismo entra en la cuenta si no tiene un plan con más cupos. Sin entrar, queda como código.
  if (!regalo) {
    const [pase] = await db`select id from metas_pases p where transaccion = ${transaccion} and estado = 'aprobada'
      and not exists (select 1 from metas_miembros x where x.pase_id = p.id)`;
    const [actual] = await db`select p.plan from metas_miembros x join metas_pases p on p.id = x.pase_id
      where x.usuario_id = ${usuarioId} and p.estado = 'aprobada'`;
    if (pase && (!actual || PLANES[actual.plan as ClavePlan].asientos <= PLANES[plan].asientos)) {
      await db`insert into metas_miembros (usuario_id, pase_id, titular) values (${usuarioId}, ${pase.id}, true)
        on conflict (usuario_id) do update set pase_id = excluded.pase_id, titular = true, creado_at = now()`;
    }
  }
  return { estado: nuevo.length ? "aplicado" : "repetido", ...base };
};

/** Pregunta a Wompi por una transacción al volver del checkout, por si el aviso no ha llegado. */
export const verificarPagoMetas = async (db: Db, transaccion: string, pedir: typeof fetch = fetch): Promise<PagoMetas> => {
  const llave = env("WOMPI_LLAVE_PUBLICA");
  if (!llave || !/^[A-Za-z0-9-]{4,80}$/.test(transaccion)) return { estado: "ajena" };
  const base = llave.startsWith("pub_prod_") ? "https://production.wompi.co" : "https://sandbox.wompi.co";
  const r = await pedir(`${base}/v1/transactions/${transaccion}`, { signal: AbortSignal.timeout(10_000) });
  if (!r.ok) return { estado: "sin-aprobar" };
  return aplicarPagoMetas(db, ((await r.json()) as any)?.data);
};
