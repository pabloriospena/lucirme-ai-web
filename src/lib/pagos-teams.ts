// Cobro de LuciRMe Teams para empresas, corte C (definición del 15 dic 2026, precios en Reglas sección 3).
// Autónomo y Asíncrono se pagan en la web. En vivo sigue por conversación y no pasa por aquí.
// Colombia paga en pesos con Wompi, por adelantado 1, 3 o 12 meses (12 al precio de 10). Asíncrono, mínimo 3.
// Fuera de Colombia paga en dólares con Polar, suscripción mensual que se renueva sola, hasta 10 personas.
// Subir de plan aplica de inmediato; lo que sobra se suma como días. Bajar aplica al terminar lo pagado.
// El acceso dura 7 días de gracia después del último día pagado. Nada se borra al vencer.
// Recibe la conexión como parámetro para poder probarse con una base local.
import { createHash, randomBytes } from "node:crypto";
import { accesoEquipo, type Resultado } from "./equipos.ts";
import { INCLUIDAS, valorExtra } from "./equipo-personas.ts";
import { esAdmin, type Db, type Persona } from "./portal.ts";

export const PRECIO_PLAN = { autonomo: { COP: 350000, USD: 129 }, asincrono: { COP: 900000, USD: 299 } } as const;
export type PlanPago = keyof typeof PRECIO_PLAN;
export type Moneda = "COP" | "USD";
export const NOMBRE_PLAN: Record<PlanPago, string> = { autonomo: "Autónomo", asincrono: "Asíncrono" };
export const MESES = [1, 3, 12] as const;
export const GRACIA_DIAS = 7;

const no = (error: "no-encontrado" | "sin-permiso" | "vencido" | "datos") => ({ ok: false as const, error });
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const env = (n: string) => (process.env[n] || "").trim();
const esPlan = (v: unknown): v is PlanPago => v === "autonomo" || v === "asincrono";
const texto = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

export const mesesCobrados = (meses: number) => (meses === 12 ? 10 : meses);
export const minimoMeses = (plan: PlanPago) => (plan === "asincrono" ? 3 : 1);
export const mesesValidos = (plan: PlanPago) => MESES.filter((m) => m >= minimoMeses(plan));
export const valorMes = (plan: PlanPago, personas: number, moneda: Moneda) => PRECIO_PLAN[plan][moneda] + valorExtra(personas, moneda);
export const valorPeriodo = (plan: PlanPago, meses: number, personas: number, moneda: Moneda = "COP") =>
  valorMes(plan, personas, moneda) * mesesCobrados(meses);
export const formato = (v: number, moneda: Moneda) =>
  moneda === "COP" ? `${new Intl.NumberFormat("es-CO").format(v)} COP` : `${new Intl.NumberFormat("en-US").format(v)} USD`;

// Fechas de calendario, en texto YYYY-MM-DD, sin horas.
export const hoyBogota = (ahora = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(ahora);
const aFecha = (d: string) => new Date(`${d}T00:00:00Z`);
const aTexto = (d: Date) => d.toISOString().slice(0, 10);
export const sumarDias = (d: string, n: number) => { const x = aFecha(d); x.setUTCDate(x.getUTCDate() + n); return aTexto(x); };
export const sumarMeses = (d: string, n: number) => {
  const x = aFecha(d);
  const dia = x.getUTCDate();
  x.setUTCDate(1);
  x.setUTCMonth(x.getUTCMonth() + n);
  const ultimo = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate();
  x.setUTCDate(Math.min(dia, ultimo));
  return aTexto(x);
};
const diasEntre = (a: string, b: string) => Math.round((aFecha(b).getTime() - aFecha(a).getTime()) / 86_400_000);

// Referencia de Wompi: lleva todo lo necesario para recalcular el monto al recibir el aviso. Nunca se confía en el monto pedido.
// Plan: lt_<equipo>_<a|s><meses>p<personas>_<azar>. Personas que faltan del periodo: lt_<equipo>_e<dias>p<de>t<a>_<azar>.
export const referenciaWompi = (equipoId: string, plan: PlanPago, meses: number, personas: number) =>
  `lt_${equipoId}_${plan === "asincrono" ? "s" : "a"}${meses}p${personas}_${randomBytes(6).toString("hex")}`;
export const referenciaPersonas = (equipoId: string, dias: number, de: number, a: number) =>
  `lt_${equipoId}_e${dias}p${de}t${a}_${randomBytes(6).toString("hex")}`;
// Lo que suman las personas nuevas por los días que quedan del periodo, en pesos redondeados a la centena.
export const valorPersonas = (dias: number, de: number, a: number) =>
  Math.round(((valorExtra(a, "COP") - valorExtra(de, "COP")) * dias) / 30 / 100) * 100;
const REFERENCIA = new RegExp(`^lt_(${UUID})_([as])(\\d{1,2})p(\\d{1,4})_[0-9a-f]{6,32}$`, "i");
const REFERENCIA_PERSONAS = new RegExp(`^lt_(${UUID})_e(\\d{1,3})p(\\d{1,4})t(\\d{1,4})_[0-9a-f]{6,32}$`, "i");
export const leerReferencia = (r: string) => {
  const m = REFERENCIA.exec(r);
  if (!m) return null;
  const plan: PlanPago = m[2].toLowerCase() === "s" ? "asincrono" : "autonomo";
  const meses = Number(m[3]), personas = Number(m[4]);
  if (!mesesValidos(plan).includes(meses as 1 | 3 | 12) || personas < 1) return null;
  return { equipoId: m[1].toLowerCase(), plan, meses, personas };
};
export const leerReferenciaPersonas = (r: string) => {
  const m = REFERENCIA_PERSONAS.exec(r);
  if (!m) return null;
  const dias = Number(m[2]), de = Number(m[3]), a = Number(m[4]);
  if (dias < 1 || dias > 400 || de < 1 || a <= de || valorPersonas(dias, de, a) <= 0) return null;
  return { equipoId: m[1].toLowerCase(), dias, de, a };
};
export const esReferenciaTeams = (r: string) => r.startsWith("lt_");

export const wompiListo = () => Boolean(env("WOMPI_LLAVE_PUBLICA") && env("WOMPI_SECRETO_INTEGRIDAD"));
const montoReferencia = (r: string) => {
  const x = leerReferencia(r);
  if (x) return valorPeriodo(x.plan, x.meses, x.personas, "COP");
  const y = leerReferenciaPersonas(r);
  return y ? valorPersonas(y.dias, y.de, y.a) : undefined;
};
export const urlWompi = (referencia: string, email: string, volver: string): string | null => {
  const valor = montoReferencia(referencia);
  if (!valor || !wompiListo()) return null;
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
  if (CORREO.test(email)) u.searchParams.set("customer-data:email", email);
  return u.href;
};

// Polar: POLAR_TEAMS = {"autonomo": {"enlace": "https://buy.polar.sh/...", "producto": "id"}, "asincrono": {...}}.
// Sin esa variable no aparece el pago en dólares. POLAR_PORTAL es la dirección del portal de clientes de Polar.
export const polarTeams = (): Partial<Record<PlanPago, { enlace: string; producto: string }>> => {
  try {
    const m = JSON.parse(env("POLAR_TEAMS") || "{}");
    const salida: Partial<Record<PlanPago, { enlace: string; producto: string }>> = {};
    for (const plan of ["autonomo", "asincrono"] as const) {
      const x = m?.[plan];
      if (x && /^https:\/\/((sandbox|buy|sandbox-api|api)\.)?polar\.sh\//.test(String(x.enlace)) && String(x.producto)) {
        salida[plan] = { enlace: String(x.enlace), producto: String(x.producto) };
      }
    }
    return salida;
  } catch { return {}; }
};
export const portalPolar = () => (/^https:\/\/([a-z-]+\.)?polar\.sh\//.test(env("POLAR_PORTAL")) ? env("POLAR_PORTAL") : "");

// Lo que ve el líder en Plan y pago.
export const verCobro = async (db: Db, p: Persona, equipoId: string) => {
  const a = await accesoEquipo(db, p, equipoId);
  if (!a || a.rol !== "lider") return undefined;
  const [x] = await db`
    select plan, estado, pais, razon_social, nit, correo_factura, to_char(pagado_hasta, 'YYYY-MM-DD') as pagado_hasta,
      plan_siguiente, to_char(cambio_el, 'YYYY-MM-DD') as cambio_el, cancelada_at is not null as cancelada, polar_suscripcion, personas_pagadas,
      (select count(*)::int from equipo_miembros m where m.equipo_id = e.equipo_id and m.archivado_at is null) as personas,
      (select count(*)::int from equipo_revisiones r where r.equipo_id = e.equipo_id
         and r.created_at >= (date_trunc('month', now() at time zone 'America/Bogota') at time zone 'America/Bogota')) as revisiones
    from equipo_empresas e where e.equipo_id = ${a.id}`;
  if (!x) return undefined;
  const pagos = await db`
    select id, proveedor, concepto, plan, meses, personas, monto, moneda, to_char(created_at at time zone 'America/Bogota', 'YYYY-MM-DD') as dia,
      to_char(pagado_hasta, 'YYYY-MM-DD') as hasta
    from equipo_pagos where equipo_id = ${a.id} order by created_at desc`;
  return {
    id: a.id, nombre: a.nombre, hasta: a.hasta, vencido: a.vencido, estado: x.estado as "prueba" | "activa",
    plan: (x.plan ?? undefined) as "autonomo" | "asincrono" | "en-vivo" | undefined, pais: x.pais as string,
    moneda: (x.pais === "Colombia" ? "COP" : "USD") as Moneda,
    factura: { razonSocial: (x.razon_social ?? "") as string, nit: (x.nit ?? "") as string, correo: (x.correo_factura ?? "") as string },
    pagadoHasta: (x.pagado_hasta ?? undefined) as string | undefined,
    planSiguiente: (x.plan_siguiente ?? undefined) as PlanPago | undefined, cambioEl: (x.cambio_el ?? undefined) as string | undefined,
    cancelada: Boolean(x.cancelada), polar: Boolean(x.polar_suscripcion), personas: x.personas as number,
    personasPagadas: Math.max((x.personas_pagadas ?? INCLUIDAS) as number, INCLUIDAS), revisiones: x.revisiones as number,
    pagos: pagos.map((y) => ({
      id: y.id as string, proveedor: y.proveedor as string, concepto: y.concepto as "plan" | "personas", plan: y.plan as PlanPago, meses: y.meses as number, personas: y.personas as number,
      monto: Number(y.monto), moneda: y.moneda as Moneda, dia: y.dia as string, hasta: y.hasta as string,
    })),
  };
};
export type Cobro = NonNullable<Awaited<ReturnType<typeof verCobro>>>;
// En pesos, si el equipo creció por encima de lo pagado y el periodo sigue: cuántos días quedan y cuánto cuesta.
export const faltan = (c: Cobro, hoy = hoyBogota()) => {
  if (c.moneda !== "COP" || c.polar || !c.pagadoHasta || c.pagadoHasta < hoy || (c.plan !== "autonomo" && c.plan !== "asincrono")) return undefined;
  if (c.personas <= c.personasPagadas) return undefined;
  const dias = diasEntre(hoy, c.pagadoHasta) + 1;
  const valor = valorPersonas(dias, c.personasPagadas, c.personas);
  return valor > 0 ? { dias, de: c.personasPagadas, a: c.personas, valor } : undefined;
};
export const facturaCompleta = (c: Cobro) => Boolean(c.factura.razonSocial && c.factura.nit && CORREO.test(c.factura.correo));

const lider = async (db: Db, p: Persona, equipoId: string) => {
  const a = await accesoEquipo(db, p, equipoId);
  if (!a || a.rol !== "lider") return no("no-encontrado");
  const [x] = await db`select 1 from equipo_empresas where equipo_id = ${a.id}`;
  return x ? { ok: true as const, a } : no("no-encontrado");
};

export const guardarFactura = async (db: Db, p: Persona, equipoId: string, d: { razonSocial: unknown; nit: unknown; correo: unknown }): Promise<Resultado> => {
  const l = await lider(db, p, equipoId);
  if (!l.ok) return l;
  const razon = texto(d.razonSocial, 160), nit = texto(d.nit, 40), correo = texto(d.correo, 160).toLowerCase();
  if (!razon || !nit || !CORREO.test(correo)) return no("datos");
  await db`update equipo_empresas set razon_social = ${razon}, nit = ${nit}, correo_factura = ${correo} where equipo_id = ${l.a.id}`;
  return { ok: true };
};

// Prepara un pago. Wompi devuelve la referencia firmada; Polar deja anotado quién lo abrió, para reconocer el aviso.
export const prepararPago = async (
  db: Db, p: Persona, equipoId: string, d: { proveedor: unknown; plan: unknown; meses?: unknown; personas?: unknown },
): Promise<Resultado<{ proveedor: "wompi"; referencia: string } | { proveedor: "polar"; enlace: string }>> => {
  const l = await lider(db, p, equipoId);
  if (!l.ok) return l;
  const c = await verCobro(db, p, equipoId);
  if (d.proveedor === "wompi-personas") d = { ...d, plan: c?.plan };
  if (!esPlan(d.plan)) return no("datos");
  if (!c || !facturaCompleta(c)) return no("datos");
  if (d.proveedor === "wompi") {
    const meses = Number(d.meses), personas = Math.max(Number(d.personas) || 0, c.personas, 1);
    if (!mesesValidos(d.plan).includes(meses as 1 | 3 | 12) || personas > 5000 || !wompiListo()) return no("datos");
    return { ok: true, proveedor: "wompi", referencia: referenciaWompi(l.a.id, d.plan, meses, personas) };
  }
  if (d.proveedor === "wompi-personas") {
    const f = faltan(c);
    if (!f || !wompiListo()) return no("datos");
    return { ok: true, proveedor: "wompi", referencia: referenciaPersonas(l.a.id, f.dias, f.de, f.a) };
  }
  if (d.proveedor === "polar") {
    const enlace = polarTeams()[d.plan]?.enlace;
    if (!enlace || c.personas > INCLUIDAS) return no("datos");
    await db`insert into equipo_checkouts (equipo_id, email, plan) values (${l.a.id}, ${p.email}, ${d.plan})`;
    const u = new URL(enlace);
    u.searchParams.set("customer_email", p.email);
    return { ok: true, proveedor: "polar", enlace: u.href };
  }
  return no("datos");
};

const ORDEN: Record<PlanPago, number> = { autonomo: 1, asincrono: 2 };

/**
 * Aplica un pago confirmado una sola vez. Devuelve qué hizo, para el registro del aviso.
 * Mismo plan o sin periodo vigente: suma los meses. Subir: arranca hoy y lo que sobraba se suma en días al precio del nuevo.
 * Bajar: el plan nuevo empieza al terminar lo pagado.
 */
export const aplicarPago = async (
  db: Db, d: { id: string; equipoId: string; proveedor: "wompi" | "polar"; plan: PlanPago; meses: number; personas: number; monto: number; moneda: Moneda; referencia: string },
  hoy = hoyBogota(),
): Promise<string> => {
  const [x] = await db`
    select plan, to_char(pagado_hasta, 'YYYY-MM-DD') as pagado_hasta, plan_siguiente, razon_social, nit, correo_factura
    from equipo_empresas where equipo_id = ${d.equipoId}`;
  if (!x) return "sin-empresa";
  const vigente = x.pagado_hasta && x.pagado_hasta >= hoy ? (x.pagado_hasta as string) : undefined;
  const actual = esPlan(x.plan) ? x.plan : undefined;
  let plan: PlanPago = d.plan, pagadoHasta: string, siguiente: PlanPago | null = null, cambio: string | null = null, que: string;
  if (!vigente || !actual || actual === d.plan) {
    pagadoHasta = sumarDias(sumarMeses(vigente ? sumarDias(vigente, 1) : hoy, d.meses), -1);
    que = vigente && actual === d.plan ? "renovado" : "activado";
  } else if (ORDEN[d.plan] > ORDEN[actual]) {
    const sobran = diasEntre(hoy, vigente);
    const convertidos = Math.floor((sobran * PRECIO_PLAN[actual][d.moneda]) / PRECIO_PLAN[d.plan][d.moneda]);
    pagadoHasta = sumarDias(sumarMeses(hoy, d.meses), convertidos - 1);
    que = "subio";
  } else {
    plan = actual;
    siguiente = d.plan;
    cambio = sumarDias(vigente, 1);
    pagadoHasta = sumarDias(sumarMeses(cambio, d.meses), -1);
    que = "bajara";
  }
  const nuevo = await db`
    insert into equipo_pagos (id, equipo_id, proveedor, plan, meses, personas, monto, moneda, referencia, razon_social, nit, correo_factura, pagado_hasta)
    values (${d.id}, ${d.equipoId}, ${d.proveedor}, ${d.plan}, ${d.meses}, ${d.personas}, ${d.monto}, ${d.moneda}, ${d.referencia},
      ${x.razon_social ?? ""}, ${x.nit ?? ""}, ${x.correo_factura ?? ""}, ${pagadoHasta}::date)
    on conflict (id) do nothing returning id`;
  if (!nuevo.length) return "repetido";
  await db`
    update equipo_empresas set plan = ${plan}, estado = 'activa', activada_at = coalesce(activada_at, now()), personas_pagadas = ${d.personas},
      pagado_hasta = ${pagadoHasta}::date, plan_siguiente = ${siguiente}, cambio_el = ${cambio}::date, cancelada_at = null, motivo_cancelacion = null
    where equipo_id = ${d.equipoId}`;
  await db`update equipos set acceso_hasta = greatest(acceso_hasta, ${sumarDias(pagadoHasta, GRACIA_DIAS)}::date) where id = ${d.equipoId}`;
  return que;
};

// Personas que se suman a mitad del periodo en pesos: queda el pago para facturar y sube lo que cubre el periodo.
export const aplicarPersonas = async (db: Db, d: { id: string; equipoId: string; personas: number; monto: number; referencia: string }) => {
  const [x] = await db`
    select plan, to_char(pagado_hasta, 'YYYY-MM-DD') as pagado_hasta, razon_social, nit, correo_factura
    from equipo_empresas where equipo_id = ${d.equipoId}`;
  if (!x || !esPlan(x.plan) || !x.pagado_hasta) return "sin-periodo";
  const nuevo = await db`
    insert into equipo_pagos (id, equipo_id, proveedor, concepto, plan, meses, personas, monto, moneda, referencia, razon_social, nit, correo_factura, pagado_hasta)
    values (${d.id}, ${d.equipoId}, 'wompi', 'personas', ${x.plan}, 1, ${d.personas}, ${d.monto}, 'COP', ${d.referencia},
      ${x.razon_social ?? ""}, ${x.nit ?? ""}, ${x.correo_factura ?? ""}, ${x.pagado_hasta}::date)
    on conflict (id) do nothing returning id`;
  if (!nuevo.length) return "repetido";
  await db`update equipo_empresas set personas_pagadas = greatest(coalesce(personas_pagadas, 0), ${d.personas}) where equipo_id = ${d.equipoId}`;
  return "personas";
};

// Bajar de plan aplica al terminar lo pagado: se cumple la primera vez que alguien abre el equipo después de esa fecha.
export const sincronizarPlan = async (db: Db, equipoId: string, hoy = hoyBogota()) => {
  try {
    await db`update equipo_empresas set plan = plan_siguiente, plan_siguiente = null, cambio_el = null
      where equipo_id = ${equipoId} and plan_siguiente is not null and cambio_el <= ${hoy}::date`;
  } catch {}
};

// Aviso de Wompi ya autenticado. Recalcula el monto desde la referencia: si no coincide, no aplica nada.
// Para medir: quien recibe el aviso pasa esta función y se entera de qué pasó y en qué empresa.
export type AlAplicar = (estado: string, equipoId: string, datos: Record<string, unknown>) => Promise<void> | void;
const avisar = async (alAplicar: AlAplicar | undefined, estado: string, equipoId: string, datos: Record<string, unknown>) => {
  try { await alAplicar?.(estado, equipoId, datos); } catch {}
  return estado;
};

export const aplicarWompiTeams = async (db: Db, t: any, alAplicar?: AlAplicar): Promise<string> => {
  const ref = String(t?.reference ?? "");
  const y = leerReferenciaPersonas(ref);
  if (y) {
    if (t?.status !== "APPROVED") return "sin-aprobar";
    const monto = valorPersonas(y.dias, y.de, y.a);
    if (t?.currency !== "COP" || Number(t?.amount_in_cents) !== monto * 100) return "monto-distinto";
    return avisar(alAplicar, await aplicarPersonas(db, { id: `wompi:${String(t.id)}`, equipoId: y.equipoId, personas: y.a, monto, referencia: ref }), y.equipoId, { proveedor: "wompi", concepto: "personas", personas: y.a });
  }
  const x = leerReferencia(ref);
  if (!x) return "referencia-ajena";
  if (t?.status !== "APPROVED") return "sin-aprobar";
  const monto = valorPeriodo(x.plan, x.meses, x.personas, "COP");
  if (t?.currency !== "COP" || Number(t?.amount_in_cents) !== monto * 100) return "monto-distinto";
  const estado = await aplicarPago(db, { id: `wompi:${String(t.id)}`, equipoId: x.equipoId, proveedor: "wompi", plan: x.plan, meses: x.meses, personas: x.personas, monto, moneda: "COP", referencia: String(t.reference) });
  return avisar(alAplicar, estado, x.equipoId, { proveedor: "wompi", plan: x.plan, meses: x.meses, personas: x.personas });
};

const planDeProducto = (producto: string): PlanPago | undefined => {
  const m = polarTeams();
  return (Object.keys(m) as PlanPago[]).find((k) => m[k]?.producto === producto);
};
export const esAvisoPolarTeams = (cuerpo: any) => Boolean(planDeProducto(String(cuerpo?.data?.product_id ?? cuerpo?.data?.product?.id ?? "")));

// Aviso de Polar ya autenticado, de un producto de Teams.
// El primer cobro de la suscripción se reconoce por el correo de quien abrió el pago en los últimos 3 días.
// Los siguientes, por el id de la suscripción.
export const aplicarPolarTeams = async (db: Db, cuerpo: any, alAplicar?: AlAplicar): Promise<string> => {
  const d = cuerpo?.data;
  const plan = planDeProducto(String(d?.product_id ?? d?.product?.id ?? ""));
  if (!plan) return "producto-ajeno";
  const tipo = String(cuerpo?.type ?? "");
  const suscripcion = String(tipo.startsWith("subscription.") ? d?.id ?? "" : d?.subscription_id ?? "");
  const porSuscripcion = async () => suscripcion
    ? ((await db`select equipo_id from equipo_empresas where polar_suscripcion = ${suscripcion}`)[0]?.equipo_id as string | undefined)
    : undefined;
  if (tipo === "order.paid") {
    if (d?.billing_reason === "subscription_update") return "prorrateo-sin-cambio";
    let equipoId = await porSuscripcion();
    if (!equipoId) {
      const email = String(d?.customer?.email ?? "").trim().toLowerCase();
      const [c] = await db`
        select equipo_id from equipo_checkouts where email = ${email} and plan = ${plan} and created_at > now() - interval '3 days'
        order by created_at desc limit 1`;
      equipoId = c?.equipo_id as string | undefined;
      if (!equipoId) return "sin-equipo";
      if (suscripcion) await db`update equipo_empresas set polar_suscripcion = ${suscripcion} where equipo_id = ${equipoId}`;
    }
    const [m] = await db`select count(*)::int as n from equipo_miembros where equipo_id = ${equipoId} and archivado_at is null`;
    const estado = await aplicarPago(db, {
      id: `polar:${String(d?.id ?? "")}`, equipoId, proveedor: "polar", plan, meses: 1, personas: Math.max(m?.n ?? 1, 1),
      monto: Math.round(Number(d?.total_amount ?? d?.amount ?? 0) / 100), moneda: "USD", referencia: suscripcion,
    });
    return avisar(alAplicar, estado, equipoId, { proveedor: "polar", plan, meses: 1 });
  }
  const equipoId = await porSuscripcion();
  if (!equipoId) return "sin-equipo";
  // Cambio de plan en el portal de Polar: Polar cobra la diferencia y el plan cambia de una vez.
  if (tipo === "subscription.updated") {
    await db`update equipo_empresas set plan = ${plan}, plan_siguiente = null, cambio_el = null where equipo_id = ${equipoId}`;
    if (d?.cancel_at_period_end) await db`update equipo_empresas set cancelada_at = coalesce(cancelada_at, now()) where equipo_id = ${equipoId}`;
    return avisar(alAplicar, d?.cancel_at_period_end ? "cancelado" : "actualizado", equipoId, { proveedor: "polar", plan });
  }
  if (tipo === "subscription.canceled" || tipo === "subscription.revoked") {
    await db`update equipo_empresas set cancelada_at = coalesce(cancelada_at, now()) where equipo_id = ${equipoId}`;
    return avisar(alAplicar, "cancelado", equipoId, { proveedor: "polar", plan });
  }
  return "sin-accion";
};

// Cancelar en pesos: no hay cobro automático que detener. Queda anotado y el acceso sigue hasta el fin de lo pagado.
export const cancelar = async (db: Db, p: Persona, equipoId: string, motivo: unknown): Promise<Resultado> => {
  const l = await lider(db, p, equipoId);
  if (!l.ok) return l;
  const m = texto(motivo, 300);
  if (!m) return no("datos");
  const f = await db`update equipo_empresas set cancelada_at = now(), motivo_cancelacion = ${m}, plan_siguiente = null, cambio_el = null
    where equipo_id = ${l.a.id} and pagado_hasta is not null returning equipo_id`;
  return f.length ? { ok: true } : no("datos");
};

// Para la pantalla Confirmando tu pago: si el aviso ya llegó.
export const pagoConfirmado = async (db: Db, p: Persona, equipoId: string, transaccion: unknown) => {
  const l = await lider(db, p, equipoId);
  if (!l.ok || typeof transaccion !== "string" || !/^[A-Za-z0-9_-]{4,80}$/.test(transaccion)) return false;
  const [f] = await db`select 1 from equipo_pagos where equipo_id = ${l.a.id} and id = ${`wompi:${transaccion}`}`;
  return Boolean(f);
};

// Consola de Pablo: pagos que falta facturar, con los datos de la empresa al momento de pagar.
export const pagosPorFacturar = async (db: Db, p: Persona) => {
  if (!(await esAdmin(db, p))) return undefined;
  const f = await db`
    select g.id, e.nombre, g.proveedor, g.concepto, g.plan, g.meses, g.personas, g.monto, g.moneda, g.razon_social, g.nit, g.correo_factura,
      to_char(g.created_at at time zone 'America/Bogota', 'YYYY-MM-DD') as dia
    from equipo_pagos g join equipos e on e.id = g.equipo_id where g.facturado_at is null order by g.created_at`;
  return f.map((x) => ({
    id: x.id as string, equipo: x.nombre as string, proveedor: x.proveedor as string, concepto: x.concepto as "plan" | "personas", plan: x.plan as PlanPago, meses: x.meses as number,
    personas: x.personas as number, monto: Number(x.monto), moneda: x.moneda as Moneda, razonSocial: x.razon_social as string,
    nit: x.nit as string, correo: x.correo_factura as string, dia: x.dia as string,
  }));
};

export const marcarFacturado = async (db: Db, p: Persona, id: unknown): Promise<Resultado> => {
  if (!(await esAdmin(db, p))) return no("sin-permiso");
  if (typeof id !== "string" || !id) return no("datos");
  const f = await db`update equipo_pagos set facturado_at = now() where id = ${id} and facturado_at is null returning id`;
  return f.length ? { ok: true } : no("no-encontrado");
};
