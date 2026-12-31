// Premium, el plan único para personas (Personas, corte B, definición del 15 dic 2026, secciones 3.6, 3.7 y 3.9).
// Precio, pago en pesos y puntos: Reglas sección 3, con el sí de Pablo del 15 al 17 dic 2026.
// Fuera de Colombia: Polar, suscripción mensual que se renueva sola. El producto de Polar es el de SLUG_SUSCRIPCION.
// En Colombia: Wompi por adelantado 1, 3 o 12 meses, 12 al precio de 10, igual que empresas, porque Wompi no cobra solo.
// En pesos el acceso sigue 7 días de gracia después del último día pagado, con aviso. Nada se borra al vencer o cancelar.
// Recibe la conexión como parámetro para poder probarse con una base local.
import { createHash, randomBytes } from "node:crypto";
import { contenidoDePago } from "./pagos/accesos.ts";
import { PRODUCTOS, SLUG_SUSCRIPCION } from "./pagos/productos.ts";
import { hoyBogota, sumarDias, sumarMeses, mesesCobrados, formato, type Moneda } from "./pagos-teams.ts";

type Db = (partes: TemplateStringsArray, ...valores: unknown[]) => Promise<any[]>;

export const PRECIO_PREMIUM = { USD: 8, COP: 26000 } as const;
export const MESES_PREMIUM = [1, 3, 12] as const;
export type MesesPremium = (typeof MESES_PREMIUM)[number];
export const GRACIA_PREMIUM = 7;
/** Días antes del fin de lo pagado en que Mi suscripción avisa para pagar el siguiente periodo en pesos. */
export const AVISO_RENOVAR = 7;

export const valorPremium = (meses: number, moneda: Moneda = "COP") => PRECIO_PREMIUM[moneda] * mesesCobrados(meses);
export const textoPremium = (moneda: Moneda) => `${formato(PRECIO_PREMIUM[moneda], moneda)} al mes`;
export const monedaDe = (pais: string | null | undefined, pedida?: string | null): Moneda =>
  pedida === "COP" || pedida === "USD" ? pedida : (pais ?? "CO") === "CO" ? "COP" : "USD";

const env = (n: string) => (process.env[n] || "").trim();
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

// Producto de Polar de la suscripción, el que ya abre todo el contenido de pago desde el 9 dic 2026.
export const PRODUCTO_POLAR_PREMIUM = Object.keys(PRODUCTOS.polar).find((k) => PRODUCTOS.polar[k].slug === SLUG_SUSCRIPCION) ?? "";

/** Enlace de pago de Polar para Premium (POLAR_ENLACES, clave suscripcion-lucirme). Vacío si no está listo. */
export const enlacePolarPremium = () => {
  try {
    const v = String(JSON.parse(env("POLAR_ENLACES") || "{}")?.[SLUG_SUSCRIPCION] ?? "");
    return /^https:\/\/((sandbox|buy|sandbox-api|api)\.)?polar\.sh\//.test(v) ? v : "";
  } catch { return ""; }
};
export const wompiPremiumListo = () => Boolean(env("WOMPI_LLAVE_PUBLICA") && env("WOMPI_SECRETO_INTEGRIDAD"));
export const portalPolarPremium = () => (/^https:\/\/([a-z-]+\.)?polar\.sh\//.test(env("POLAR_PORTAL")) ? env("POLAR_PORTAL") : "");

// Referencia de Wompi: lp_<cuenta>_m<meses>_<azar>. El monto se recalcula desde aquí al recibir el aviso.
export const referenciaPremium = (usuarioId: string, meses: MesesPremium) => `lp_${usuarioId}_m${meses}_${randomBytes(6).toString("hex")}`;
const REFERENCIA = new RegExp(`^lp_(${UUID})_m(\\d{1,2})_[0-9a-f]{6,32}$`, "i");
export const leerReferenciaPremium = (r: string) => {
  const m = REFERENCIA.exec(r);
  if (!m) return null;
  const meses = Number(m[2]);
  return MESES_PREMIUM.includes(meses as MesesPremium) ? { usuarioId: m[1].toLowerCase(), meses: meses as MesesPremium } : null;
};
export const esReferenciaPremium = (r: string) => r.startsWith("lp_");

/** Checkout web de Wompi por un monto en pesos. La firma de integridad impide cambiar el monto. */
export const urlWompi = (referencia: string, valor: number, email: string, volver: string): string => {
  const monto = String(valor * 100);
  // Firma de integridad: referencia + monto + moneda + secreto (docs.wompi.co, widget y checkout web).
  const firma = createHash("sha256").update(`${referencia}${monto}COP${env("WOMPI_SECRETO_INTEGRIDAD")}`).digest("hex");
  const u = new URL("https://checkout.wompi.co/p/");
  u.searchParams.set("public-key", env("WOMPI_LLAVE_PUBLICA"));
  u.searchParams.set("currency", "COP");
  u.searchParams.set("amount-in-cents", monto);
  u.searchParams.set("reference", referencia);
  u.searchParams.set("signature:integrity", firma);
  u.searchParams.set("redirect-url", volver);
  u.searchParams.set("customer-data:email", email);
  return u.href;
};

export const urlWompiPremium = (referencia: string, email: string, volver: string): string | null => {
  const x = leerReferenciaPremium(referencia);
  return x && wompiPremiumListo() ? urlWompi(referencia, valorPremium(x.meses, "COP"), email, volver) : null;
};

export const urlPolarPremium = (email: string) => {
  const enlace = enlacePolarPremium();
  if (!enlace) return null;
  const u = new URL(enlace);
  u.searchParams.set("customer_email", email);
  return u.href;
};

// Abre o alarga el contenido de pago por origen suscripcion hasta una fecha. Una fila sin fecha (Polar activa) se queda sin fecha.
export const abrirHasta = async (db: Db, usuarioId: string, hasta: string, referencia: string) => {
  for (const r of contenidoDePago()) {
    await db`insert into contenidos (slug, tipo) values (${r.slug}, ${r.tipo}) on conflict (slug) do nothing`;
    await db`
      insert into derechos (usuario_id, contenido_slug, origen, referencia_externa, hasta)
      values (${usuarioId}, ${r.slug}, 'suscripcion', ${referencia}, (${hasta}::date + 1)::timestamp at time zone 'America/Bogota')
      on conflict (usuario_id, contenido_slug, origen) do update set
        hasta = case when derechos.hasta is null then null else greatest(derechos.hasta, excluded.hasta) end,
        referencia_externa = case when derechos.hasta is null then derechos.referencia_externa else excluded.referencia_externa end`;
  }
};

/**
 * Aplica un pago en pesos confirmado, una sola vez. Con un periodo vigente, los meses se suman al final.
 * Devuelve qué hizo: activado, renovado, repetido o sin-cuenta.
 */
export const aplicarPagoPremium = async (
  db: Db, d: { id: string; usuarioId: string; meses: MesesPremium; monto: number; referencia: string }, hoy = hoyBogota(),
): Promise<string> => {
  const [u] = await db`select id from usuarios where id = ${d.usuarioId}`;
  if (!u) return "sin-cuenta";
  const [x] = await db`select to_char(pagado_hasta, 'YYYY-MM-DD') as pagado_hasta from premium_personas where usuario_id = ${d.usuarioId}`;
  const vigente = x?.pagado_hasta && x.pagado_hasta >= hoy ? (x.pagado_hasta as string) : undefined;
  const pagadoHasta = sumarDias(sumarMeses(vigente ? sumarDias(vigente, 1) : hoy, d.meses), -1);
  const nuevo = await db`
    insert into premium_pagos (id, usuario_id, proveedor, meses, monto, moneda, referencia, pagado_hasta)
    values (${d.id}, ${d.usuarioId}, 'wompi', ${d.meses}, ${d.monto}, 'COP', ${d.referencia}, ${pagadoHasta}::date)
    on conflict (id) do nothing returning id`;
  if (!nuevo.length) return "repetido";
  await db`
    insert into premium_personas (usuario_id, proveedor, pagado_hasta)
    values (${d.usuarioId}, 'wompi', ${pagadoHasta}::date)
    on conflict (usuario_id) do update set proveedor = 'wompi', pagado_hasta = excluded.pagado_hasta,
      cancelada_at = null, motivo_cancelacion = null, updated_at = now()`;
  await abrirHasta(db, d.usuarioId, sumarDias(pagadoHasta, GRACIA_PREMIUM), `premium:${d.id}`);
  return vigente ? "renovado" : "activado";
};

/** Aviso de Wompi ya autenticado, con referencia lp_. Recalcula el monto: si no coincide, no aplica nada. */
export const aplicarWompiPremium = async (db: Db, t: any, hoy = hoyBogota()) => {
  const ref = String(t?.reference ?? "");
  const x = leerReferenciaPremium(ref);
  if (!x) return { estado: "referencia-ajena" };
  if (t?.status !== "APPROVED") return { estado: "sin-aprobar" };
  const monto = valorPremium(x.meses, "COP");
  if (t?.currency !== "COP" || Number(t?.amount_in_cents) !== monto * 100) return { estado: "monto-distinto" };
  const estado = await aplicarPagoPremium(db, { id: `wompi:${String(t.id)}`, usuarioId: x.usuarioId, meses: x.meses, monto, referencia: ref }, hoy);
  return { estado, usuarioId: x.usuarioId, meses: x.meses };
};

export const esAvisoPolarPremium = (cuerpo: any) =>
  Boolean(PRODUCTO_POLAR_PREMIUM) && String(cuerpo?.data?.product_id ?? cuerpo?.data?.product?.id ?? "") === PRODUCTO_POLAR_PREMIUM;

/**
 * Aviso de Polar de Premium, ya autenticado. Solo anota el estado para Mi suscripción: los accesos los sigue dando y
 * quitando aplicarEvento, como desde el 9 dic. La cuenta se encuentra por el correo del cliente de Polar.
 */
export const anotarPolarPremium = async (db: Db, cuerpo: any, hoy = hoyBogota()): Promise<string> => {
  const d = cuerpo?.data;
  const tipo = String(cuerpo?.type ?? "");
  const email = String(d?.customer?.email ?? "").trim().toLowerCase();
  const [u] = email ? await db`select id from usuarios where lower(email) = ${email}` : [];
  if (!u) return "sin-cuenta";
  const fin = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : undefined);
  if (tipo === "order.paid") {
    const suscripcion = String(d?.subscription_id ?? "");
    const hasta = fin(d?.subscription?.current_period_end) ?? sumarDias(sumarMeses(hoy, 1), -1);
    const nuevo = await db`
      insert into premium_pagos (id, usuario_id, proveedor, meses, monto, moneda, referencia, pagado_hasta)
      values (${`polar:${String(d?.id ?? "")}`}, ${u.id}, 'polar', 1, ${Math.round(Number(d?.total_amount ?? d?.amount ?? 0) / 100)}, 'USD', ${suscripcion}, ${hasta}::date)
      on conflict (id) do nothing returning id`;
    await db`
      insert into premium_personas (usuario_id, proveedor, pagado_hasta, polar_suscripcion)
      values (${u.id}, 'polar', ${hasta}::date, ${suscripcion || null})
      on conflict (usuario_id) do update set proveedor = 'polar', pagado_hasta = greatest(premium_personas.pagado_hasta, excluded.pagado_hasta),
        polar_suscripcion = coalesce(excluded.polar_suscripcion, premium_personas.polar_suscripcion), cancelada_at = null, updated_at = now()`;
    return nuevo.length ? "pago-anotado" : "repetido";
  }
  if (tipo.startsWith("subscription.")) {
    const hasta = fin(d?.current_period_end);
    const cancelada = Boolean(d?.cancel_at_period_end) || tipo === "subscription.canceled" || tipo === "subscription.revoked";
    await db`
      insert into premium_personas (usuario_id, proveedor, pagado_hasta, polar_suscripcion, cancelada_at)
      values (${u.id}, 'polar', ${hasta ?? null}::date, ${String(d?.id ?? "") || null}, ${cancelada ? new Date() : null})
      on conflict (usuario_id) do update set proveedor = 'polar',
        pagado_hasta = coalesce(excluded.pagado_hasta, premium_personas.pagado_hasta),
        polar_suscripcion = coalesce(excluded.polar_suscripcion, premium_personas.polar_suscripcion),
        cancelada_at = case when ${cancelada} then coalesce(premium_personas.cancelada_at, now()) else null end, updated_at = now()`;
    return cancelada ? "cancelada" : "actualizada";
  }
  return "sin-accion";
};

/** Cómo se pagó lo último: Polar se renueva sola; pesos y puntos son por adelantado y vencen. */
export type ProveedorPremium = "wompi" | "polar" | "puntos";
const porAdelantado = (p: ProveedorPremium) => p !== "polar";

export type EstadoPremium = "activa" | "por-renovar" | "gracia" | "vencida" | "cancelada" | "terminada";
export interface MiPremium {
  proveedor: ProveedorPremium;
  pagadoHasta?: string;
  cancelada: boolean;
  estado: EstadoPremium;
  /** Último día de acceso en pesos, contando la gracia. */
  accesoHasta?: string;
  pagos: { id: string; proveedor: string; meses: number; monto: number; moneda: Moneda; dia: string; hasta: string }[];
}

/** En qué va la suscripción. activa también cuenta como Premium mientras dure la gracia o lo cancelado. */
export const estadoPremium = (proveedor: ProveedorPremium, pagadoHasta: string | undefined, cancelada: boolean, hoy = hoyBogota()): EstadoPremium => {
  if (!pagadoHasta) return cancelada ? "terminada" : "activa";
  if (pagadoHasta >= hoy) {
    if (cancelada) return "cancelada";
    if (porAdelantado(proveedor) && sumarDias(hoy, AVISO_RENOVAR) >= pagadoHasta) return "por-renovar";
    return "activa";
  }
  if (porAdelantado(proveedor) && !cancelada && sumarDias(pagadoHasta, GRACIA_PREMIUM) >= hoy) return "gracia";
  // Polar decide la gracia de un cobro fallido: mientras no cancele, sigue activa aunque la fecha anotada haya pasado.
  if (proveedor === "polar" && !cancelada) return "activa";
  return cancelada ? "terminada" : "vencida";
};
export const tienePremium = (e: EstadoPremium | undefined) => e === "activa" || e === "por-renovar" || e === "gracia" || e === "cancelada";

export const leerPremium = async (db: Db, usuarioId: string, hoy = hoyBogota()): Promise<MiPremium | undefined> => {
  const [x] = await db`
    select proveedor, to_char(pagado_hasta, 'YYYY-MM-DD') as pagado_hasta, cancelada_at is not null as cancelada
    from premium_personas where usuario_id = ${usuarioId}`;
  if (!x) return undefined;
  const pagos = await db`
    select id, proveedor, meses, monto, moneda, to_char(created_at at time zone 'America/Bogota', 'YYYY-MM-DD') as dia,
      to_char(pagado_hasta, 'YYYY-MM-DD') as hasta
    from premium_pagos where usuario_id = ${usuarioId} order by created_at desc limit 24`;
  const proveedor = x.proveedor as ProveedorPremium;
  const pagadoHasta = (x.pagado_hasta ?? undefined) as string | undefined;
  return {
    proveedor, pagadoHasta, cancelada: Boolean(x.cancelada),
    estado: estadoPremium(proveedor, pagadoHasta, Boolean(x.cancelada), hoy),
    accesoHasta: porAdelantado(proveedor) && pagadoHasta ? sumarDias(pagadoHasta, GRACIA_PREMIUM) : undefined,
    pagos: pagos.map((p) => ({
      id: p.id as string, proveedor: p.proveedor as string, meses: p.meses as number, monto: Number(p.monto), moneda: p.moneda as Moneda,
      dia: p.dia as string, hasta: p.hasta as string,
    })),
  };
};

/** Cancelar: queda el motivo. En pesos no hay cobro que detener; en dólares la renovación se detiene en el portal de Polar. */
export const cancelarPremium = async (db: Db, usuarioId: string, motivo: unknown) => {
  const m = typeof motivo === "string" ? motivo.replace(/\s+/g, " ").trim().slice(0, 300) : "";
  if (!m) return { ok: false as const, error: "motivo" as const };
  const f = await db`
    update premium_personas set motivo_cancelacion = ${m},
      cancelada_at = case when proveedor <> 'polar' then coalesce(cancelada_at, now()) else cancelada_at end, updated_at = now()
    where usuario_id = ${usuarioId} returning proveedor`;
  return f.length ? { ok: true as const, proveedor: f[0].proveedor as ProveedorPremium } : { ok: false as const, error: "sin-premium" as const };
};

/** Para la pantalla Confirmando tu pago: si el aviso de Wompi ya llegó para esta cuenta. */
export const pagoPremiumConfirmado = async (db: Db, usuarioId: string, transaccion: string) => {
  if (!/^[A-Za-z0-9_-]{4,80}$/.test(transaccion)) return false;
  const [f] = await db`select 1 from premium_pagos where usuario_id = ${usuarioId} and id = ${`wompi:${transaccion}`}`;
  return Boolean(f);
};
