// Comparopóliza (lucirme.com/comparopoliza, proyecto aparte) cobra Asesor Pro en pesos con la cuenta de Wompi de LuciRMe.
// Las llaves de Wompi viven solo en esta web, así que aquí se firma el cobro y aquí llega el aviso, que se aplica
// directo en la base comparopoliza del mismo proyecto de Neon (Pablo, 14 dic 2026).
// Precio: 95.000 COP por un mes de Pro (Pablo, 14 dic 2026). El monto va fijo aquí, no sale de la petición.
import { createHash } from "node:crypto";
import { neon } from "@neondatabase/serverless";

export const CENTAVOS_COMPAROPOLIZA = 9_500_000;
const REFERENCIA = /^cp_([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})_[0-9a-f]{6,32}$/;
const VOLVER = "https://lucirme.com/comparopoliza/configuracion?pago=wompi";
const env = (n: string) => (process.env[n] || "").trim();

export const esReferenciaComparopoliza = (referencia: string) => REFERENCIA.test(referencia);

/** Checkout de Wompi para un mes de Asesor Pro. null si falta alguna llave o la referencia no es de Comparopóliza. */
export const urlCobroComparopoliza = (referencia: string, email: string): string | null => {
  if (!esReferenciaComparopoliza(referencia) || !env("WOMPI_LLAVE_PUBLICA") || !env("WOMPI_SECRETO_INTEGRIDAD")) return null;
  const monto = String(CENTAVOS_COMPAROPOLIZA);
  // Firma de integridad: referencia + monto + moneda + secreto (docs.wompi.co, widget y checkout web).
  const firma = createHash("sha256").update(`${referencia}${monto}COP${env("WOMPI_SECRETO_INTEGRIDAD")}`).digest("hex");
  const u = new URL("https://checkout.wompi.co/p/");
  u.searchParams.set("public-key", env("WOMPI_LLAVE_PUBLICA"));
  u.searchParams.set("currency", "COP");
  u.searchParams.set("amount-in-cents", monto);
  u.searchParams.set("reference", referencia);
  u.searchParams.set("signature:integrity", firma);
  u.searchParams.set("redirect-url", VOLVER);
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) u.searchParams.set("customer-data:email", email);
  return u.href;
};

/** Url de la base comparopoliza: la misma DATABASE_URL de la web con otro nombre de base. */
const urlBase = () => {
  const url = env("COMPAROPOLIZA_DATABASE_URL") || env("DATABASE_URL");
  if (!url) return "";
  const u = new URL(url);
  if (!env("COMPAROPOLIZA_DATABASE_URL")) u.pathname = "/comparopoliza";
  return u.toString();
};

type Consulta = (texto: string, params: unknown[]) => Promise<Record<string, unknown>[]>;
const consultaNeon = (): Consulta => {
  const s = neon(urlBase());
  return (t, p) => s.query(t, p) as Promise<Record<string, unknown>[]>;
};

/**
 * Aplica un aviso de Wompi ya autenticado. Un pago aprobado de 95.000 COP suma un mes de Pro desde hoy o desde el
 * vencimiento que tenga. Cada transacción cuenta una sola vez (tabla pagos).
 */
export const aplicarPagoComparopoliza = async (transaccion: any, q: Consulta = consultaNeon()): Promise<string> => {
  const m = REFERENCIA.exec(String(transaccion?.reference ?? ""));
  if (!m) return "referencia-ajena";
  if (transaccion?.status !== "APPROVED") return "sin-aprobar";
  if (transaccion?.currency !== "COP" || Number(transaccion?.amount_in_cents) !== CENTAVOS_COMPAROPOLIZA) return "monto-distinto";
  const nuevo = await q(
    `insert into pagos (id, corredor_id, proveedor, monto_centavos, moneda, detalle)
     select $1, id, 'wompi', $3, 'COP', $4 from corredores_perfil where id::text = $2
     on conflict (id) do nothing returning id`,
    [`wompi:${String(transaccion.id)}`, m[1], CENTAVOS_COMPAROPOLIZA, String(transaccion.reference)],
  );
  if (!nuevo.length) return "repetido-o-sin-corredor";
  await q(
    `update corredores_perfil set plan_suscripcion = 'pro', plan_origen = 'wompi',
       plan_vence = greatest(now(), coalesce(plan_vence, now())) + interval '1 month', updated_at = now()
     where id::text = $1`,
    [m[1]],
  );
  return "pro-un-mes";
};
