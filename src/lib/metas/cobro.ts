// Cobro de los planes de Metas y propósitos. Un solo pago, sin renovación. En pesos con Wompi y en dólares con Polar.
// El monto va fijo en catalogo.ts y no sale de la petición. La referencia mt_<plan>_<yo|regalo>_<usuario>_<azar> dice
// qué abre el pago, y se aplica con el aviso de Wompi y también al volver del checkout.
import { createHash, randomBytes } from "node:crypto";
import type { Db } from "../cuenta-datos.ts";
import { CON_PUNTOS, DESCUENTO, PLANES, REGALO, VENCE_MITAD_MS, centavosConCodigo, esPlan, hayDescuento, hayRegalo, slugMitad, slugMitadPagada, type ClavePlan } from "./catalogo.ts";
import { entrarAlPase } from "./datos.ts";

const env = (n: string) => (process.env[n] || "").trim();
// "mitad" es el plan Personal pagado mitad en pesos y mitad con puntos. "codigo" es el Personal con el descuento, o Pareja
// y Familia a mitad de precio con el código de compartir.
const REFERENCIA = /^mt_(personal|pareja|familia)_(yo|regalo|mitad|codigo)_([0-9a-f]{32})_([0-9a-f]{8})$/;
const conGuiones = (h: string) => `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;

export const esReferenciaMetas = (referencia: string) => REFERENCIA.test(referencia);
export const hayCobroMetas = () => Boolean(env("WOMPI_LLAVE_PUBLICA") && env("WOMPI_SECRETO_INTEGRIDAD"));

export const nuevoSello = () => randomBytes(4).toString("hex");

/** `mitad` es el sello con el que ya se apartaron los puntos. */
export const urlCobroMetas = (p: { plan: string; regalo: boolean; usuarioId: string; email: string; volver: string; mitad?: string; codigo?: boolean; compartido?: boolean }): string | null => {
  if (!esPlan(p.plan) || !hayCobroMetas() || (p.mitad && (p.plan !== "personal" || p.regalo))) return null;
  if (p.codigo && (p.plan !== "personal" || p.regalo || p.mitad || !hayDescuento())) return null;
  // Pareja y Familia a mitad de precio. Quien llama ya comprobó que el código de compartir existe.
  if (p.compartido && (p.plan === "personal" || p.regalo || p.mitad || p.codigo || !hayRegalo())) return null;
  const conCodigo = Boolean(p.codigo || p.compartido);
  const clase = p.mitad ? "mitad" : conCodigo ? "codigo" : p.regalo ? "regalo" : "yo";
  const referencia = `mt_${p.plan}_${clase}_${p.usuarioId.replaceAll("-", "")}_${p.mitad ?? nuevoSello()}`;
  if (!REFERENCIA.test(referencia)) return null;
  const monto = String(p.mitad ? CON_PUNTOS.centavosMitad : conCodigo ? centavosConCodigo(p.plan) : PLANES[p.plan].centavos);
  // El de la mitad vence, para que no se pague tarde con los puntos ya devueltos, y el del código vence con el código.
  // La fecha entra en la firma.
  const vence = p.mitad ? new Date(Date.now() + VENCE_MITAD_MS).toISOString() : conCodigo ? new Date(p.compartido ? REGALO.hasta : DESCUENTO.hasta).toISOString() : "";
  const firma = createHash("sha256").update(`${referencia}${monto}COP${vence}${env("WOMPI_SECRETO_INTEGRIDAD")}`).digest("hex");
  const u = new URL("https://checkout.wompi.co/p/");
  u.searchParams.set("public-key", env("WOMPI_LLAVE_PUBLICA"));
  u.searchParams.set("currency", "COP");
  u.searchParams.set("amount-in-cents", monto);
  u.searchParams.set("reference", referencia);
  u.searchParams.set("signature:integrity", firma);
  if (vence) u.searchParams.set("expiration-time", vence);
  u.searchParams.set("redirect-url", p.volver);
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)) u.searchParams.set("customer-data:email", p.email);
  return u.href;
};

const ABC = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const codigoCon = (bytes: Uint8Array) => {
  const parte = (desde: number) => Array.from(bytes.slice(desde, desde + 4), (b) => ABC[b % ABC.length]).join("");
  return `M27 ${parte(0)} ${parte(4)}`;
};
export const nuevoCodigo = () => codigoCon(randomBytes(8));
/** El mismo pedido da siempre el mismo código, así repetirlo no gasta otro cupo. */
export const codigoDeIntento = (intento: string) => codigoCon(createHash("sha256").update(`metas:${intento}`).digest());

export interface PagoMetas {
  estado: "aplicado" | "repetido" | "sin-aprobar" | "monto-distinto" | "ajena" | "sin-usuario" | "revertido";
  usuarioId?: string;
  plan?: ClavePlan;
  regalo?: boolean;
  /** Pagado la mitad en pesos y la mitad con puntos. */
  mitad?: boolean;
  /** Pagado con el código de descuento. */
  codigo?: boolean;
}

/** Aplica una transacción ya autenticada (aviso firmado o respuesta de la API de Wompi). Cada una cuenta una sola vez. */
export const aplicarPagoMetas = async (db: Db, t: any): Promise<PagoMetas> => {
  const m = REFERENCIA.exec(String(t?.reference ?? ""));
  const transaccion = String(t?.id ?? "");
  if (!m || !transaccion) return { estado: "ajena" };
  const plan = m[1] as ClavePlan;
  const regalo = m[2] === "regalo";
  const mitad = m[2] === "mitad";
  const codigo = m[2] === "codigo";
  if (mitad && plan !== "personal") return { estado: "ajena" };
  const usuarioId = conGuiones(m[3]);
  const centavos = mitad ? CON_PUNTOS.centavosMitad : codigo ? centavosConCodigo(plan) : PLANES[plan].centavos;
  const base = { usuarioId, plan, regalo, ...(mitad && { mitad }), ...(codigo && { codigo }) };

  if (t?.status === "VOIDED") {
    await db`update metas_pases set estado = 'revertida' where transaccion = ${transaccion}`;
    if (mitad) await db`update canjes set revocado_at = now() where usuario_id = ${usuarioId}
      and contenido_slug in (${slugMitad(usuarioId, m[4])}, ${slugMitadPagada(usuarioId, m[4])})`;
    return { estado: "revertido", ...base };
  }
  if (t?.status !== "APPROVED") return { estado: "sin-aprobar", ...base };
  if (t?.currency !== "COP" || Number(t?.amount_in_cents) !== centavos) return { estado: "monto-distinto", ...base };
  if (!(await db`select 1 from usuarios where id = ${usuarioId}`).length) return { estado: "sin-usuario" };

  const correo = String(t?.customer_email ?? "").trim().toLowerCase();
  const nuevo = await abrirPase(db, { transaccion, usuarioId, correo, plan, centavos, regalo });
  // Los puntos apartados quedan gastados. Si ya se habían devuelto, se vuelven a gastar.
  if (mitad && nuevo) {
    const pagado = slugMitadPagada(usuarioId, m[4]);
    await db`insert into contenidos (slug, tipo) values (${pagado}, 'herramienta') on conflict (slug) do nothing`;
    await db`update canjes set revocado_at = null, contenido_slug = ${pagado}
      where usuario_id = ${usuarioId} and contenido_slug = ${slugMitad(usuarioId, m[4])}`;
  }
  return { estado: nuevo ? "aplicado" : "repetido", ...base };
};

/** Guarda lo pagado una sola vez y, si es para quien pagó, lo pone en su cuenta. Devuelve si era nuevo. */
export const abrirPase = async (db: Db, p: { transaccion: string; usuarioId: string | null; correo: string; plan: ClavePlan; centavos: number; regalo: boolean }) => {
  const { transaccion, usuarioId, correo, plan, centavos, regalo } = p;
  const nuevo = await db`insert into metas_pases (transaccion, comprador_id, comprador_email, plan, centavos, codigo, regalo)
    values (${transaccion}, ${usuarioId}, ${correo}, ${plan}, ${centavos}, ${nuevoCodigo()}, ${regalo})
    on conflict (transaccion) do nothing returning id`;

  // Lo comprado para uno mismo entra en la cuenta si no tiene un plan con más cupos. Sin entrar, queda como código.
  if (!regalo && usuarioId) {
    const [pase] = await db`select id from metas_pases p where transaccion = ${transaccion} and estado = 'aprobada'
      and not exists (select 1 from metas_miembros x where x.pase_id = p.id)`;
    const [actual] = await db`select p.plan from metas_miembros x join metas_pases p on p.id = x.pase_id
      where x.usuario_id = ${usuarioId} and p.estado = 'aprobada'`;
    if (pase && (!actual || PLANES[actual.plan as ClavePlan].asientos <= PLANES[plan].asientos)) {
      await entrarAlPase(db, usuarioId, pase.id, true);
    }
  }
  return nuevo.length > 0;
};

// ---------- Polar, en dólares ----------
// Productos de pago único creados en Polar el 26 dic 2026, privados y sin códigos de descuento. Los ids y los enlaces
// no son secretos. El plan sale del producto que Polar dice que se pagó, nunca de la dirección.
export const POLAR_METAS: Record<ClavePlan, { producto: string; enlace: string }> = {
  personal: { producto: "91882d03-6407-42eb-91a9-2da9481d6ed5", enlace: "https://buy.polar.sh/polar_cl_BoZVu9xWfDi8uZewmQmdB97hk2d0vwELVtgPI12bS1X" },
  pareja: { producto: "3c358a14-e131-4187-a366-afdf4636da6d", enlace: "https://buy.polar.sh/polar_cl_nUcahmZJ4V2QD1Pscktka5eu3SQIpDYcYnpvh4RdDL2" },
  familia: { producto: "510c8676-c42d-4b9e-a729-91b654722e6b", enlace: "https://buy.polar.sh/polar_cl_xn2HzOD3QAMCDeNLpUGftXm7xiZLTFBSzcbMg3B3OgS" },
};
export const planDePolar = (productoId: string) =>
  (Object.keys(POLAR_METAS) as ClavePlan[]).find((k) => POLAR_METAS[k].producto === productoId);

/** La cuenta, y si es un regalo, viajan en reference_id, que Polar copia a la orden. */
export const urlCobroPolarMetas = (p: { plan: ClavePlan; regalo: boolean; usuarioId: string; email: string }) => {
  const u = new URL(POLAR_METAS[p.plan].enlace);
  u.searchParams.set("reference_id", `mt_${p.plan}_${p.regalo ? "regalo" : "yo"}_${p.usuarioId.replaceAll("-", "")}_${randomBytes(4).toString("hex")}`);
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)) u.searchParams.set("customer_email", p.email);
  return u.href;
};

/**
 * Aplica un aviso de Polar ya autenticado. La cuenta sale de la referencia y, si no llega, del correo del pago. Sin
 * cuenta, el pase queda guardado con ese correo y entra cuando la persona abra Metas con él verificado.
 */
export const aplicarPagoPolarMetas = async (
  db: Db, e: { tipo: "aprobada" | "revertida"; transaccion: string; productoId: string; email: string }, referencia = "",
): Promise<PagoMetas> => {
  const plan = planDePolar(e.productoId);
  if (!plan || !e.transaccion) return { estado: "ajena" };
  const transaccion = `polar_${e.transaccion}`;
  if (e.tipo === "revertida") {
    await db`update metas_pases set estado = 'revertida' where transaccion = ${transaccion}`;
    return { estado: "revertido", plan };
  }
  const m = REFERENCIA.exec(referencia);
  const regalo = m?.[2] === "regalo";
  let usuarioId: string | null = m ? conGuiones(m[3]) : null;
  if (usuarioId && !(await db`select 1 from usuarios where id = ${usuarioId}`).length) usuarioId = null;
  usuarioId ??= (await db`select id from usuarios where lower(email) = ${e.email} limit 1`)[0]?.id ?? null;
  const nuevo = await abrirPase(db, { transaccion, usuarioId, correo: e.email, plan, centavos: PLANES[plan].usd * 100, regalo });
  return { estado: nuevo ? "aplicado" : "repetido", usuarioId: usuarioId ?? undefined, plan, regalo };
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
