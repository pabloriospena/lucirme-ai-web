// Premium con puntos (Reglas LuciRMe sección 3). Un mes cuesta 1.200 puntos, 1,5 veces los 8 USD (Pablo, 17 dic 2026),
// con el mismo reparto de todo canje: aprender y redes hasta el 20 % cada uno, invitados al menos el 60 %.
// Quien logra 16 invitados reales en un mes calendario tiene ese mes gratis, sin completar con otros puntos (Pablo, 9 dic 2026).
// Los dos suman un mes por adelantado, como un pago en pesos. Con Polar activa no se canjea: Polar ya cobra cada mes.
// Recibe la conexión como parámetro para poder probarse con una base local.
import type { Db } from "./cuenta-datos.ts";
import { revisarPersona } from "./atipicos.ts";
import { faltan, leerSaldo, repartir, type Saldo } from "./puntos.ts";
import { GRACIA_PREMIUM, abrirHasta, estadoPremium, type ProveedorPremium } from "./premium.ts";
import { hoyBogota, sumarDias, sumarMeses } from "./pagos-teams.ts";

export const PUNTOS_MES_PREMIUM = 1200;
export const INVITADOS_MES_GRATIS = 16;
/**
 * Por confirmar con Pablo: si el mes gratis por 16 invitados gasta puntos de invitación. Hoy no gasta nada,
 * porque la regla dice que ese mes es gratis. Cambiarlo a true hace que gaste 1.200 puntos, todos de invitación.
 */
export const MES_INVITADOS_GASTA_PUNTOS = false;

/** Mes calendario de Bogotá, AAAA-MM. */
export const mesDe = (dia: string) => dia.slice(0, 7);

/** Invitados que hicieron su primer paso dentro del mes, sin contar los congelados. */
export const invitadosDelMes = async (db: Db, usuarioId: string, mes: string) => (await db`
  select count(*)::int as n from referidos r
  where r.aliado_id = ${usuarioId}
    and to_char((select min(a.created_at) from avance_eventos a where a.usuario_id = r.referido_id and a.tipo = 'paso')
                at time zone 'America/Bogota', 'YYYY-MM') = ${mes}
    and not exists (select 1 from puntos_congelados c where c.origen = 'invitacion' and c.referencia = r.referido_id and c.estado <> 'liberado')`)[0].n as number;

export interface PuntosPremium {
  saldo: Saldo;
  costo: number;
  alcanza: boolean;
  /** Puntos de invitación que faltan para el mes, con el reparto ya aplicado. */
  faltan: number;
  mes: string;
  invitadosMes: number;
  mesGratisReclamado: boolean;
  /** Con Polar activa no se canjea ni se reclama: Polar ya cobra cada mes. */
  conPolar: boolean;
}

const leerPersona = async (db: Db, usuarioId: string, hoy: string) => {
  const [x] = await db`
    select proveedor, to_char(pagado_hasta, 'YYYY-MM-DD') as pagado_hasta, cancelada_at is not null as cancelada
    from premium_personas where usuario_id = ${usuarioId}`;
  if (!x) return { conPolar: false, vigente: undefined as string | undefined };
  const proveedor = x.proveedor as ProveedorPremium;
  const pagado = (x.pagado_hasta ?? undefined) as string | undefined;
  const estado = estadoPremium(proveedor, pagado, Boolean(x.cancelada), hoy);
  return {
    // Polar renueva sola mientras no esté cancelada. Cancelada, el mes pagado sigue y el canje espera a que termine.
    conPolar: proveedor === "polar" && (estado === "activa" || estado === "cancelada"),
    vigente: pagado && pagado >= hoy ? pagado : undefined,
  };
};

export const leerPuntosPremium = async (db: Db, usuario: { id: string; clerkUserId: string }, hoy = hoyBogota()): Promise<PuntosPremium> => {
  const mes = mesDe(hoy);
  const [saldo, invitadosMes, reclamado, persona] = await Promise.all([
    leerSaldo(db, usuario.clerkUserId),
    invitadosDelMes(db, usuario.id, mes),
    db`select 1 from premium_pagos where id = ${idMesGratis(usuario.id, mes)}`,
    leerPersona(db, usuario.id, hoy),
  ]);
  return {
    saldo, costo: PUNTOS_MES_PREMIUM, alcanza: repartir(PUNTOS_MES_PREMIUM, saldo) !== null,
    faltan: faltan(PUNTOS_MES_PREMIUM, saldo), mes, invitadosMes, mesGratisReclamado: reclamado.length > 0, conPolar: persona.conPolar,
  };
};

const idMesGratis = (usuarioId: string, mes: string) => `invitados:${usuarioId}:${mes}`;

/** Suma un mes por adelantado desde el último día pagado, o desde hoy. Devuelve el nuevo último día, o null si el pago ya estaba. */
const sumarMes = async (
  db: Db, usuarioId: string, pago: { id: string; proveedor: "puntos" | "invitados"; monto: number; invitacion: number; aprendizaje: number; redes: number },
  vigente: string | undefined, hoy: string,
) => {
  const pagadoHasta = sumarDias(sumarMeses(vigente ? sumarDias(vigente, 1) : hoy, 1), -1);
  const nuevo = await db`
    insert into premium_pagos (id, usuario_id, proveedor, meses, monto, moneda, referencia, pagado_hasta,
      puntos_invitacion, puntos_aprendizaje, puntos_redes)
    values (${pago.id}, ${usuarioId}, ${pago.proveedor}, 1, ${pago.monto}, 'PTS', ${pago.proveedor}, ${pagadoHasta}::date,
      ${pago.invitacion}, ${pago.aprendizaje}, ${pago.redes})
    on conflict (id) do nothing returning id`;
  if (!nuevo.length) return null;
  await db`
    insert into premium_personas (usuario_id, proveedor, pagado_hasta)
    values (${usuarioId}, 'puntos', ${pagadoHasta}::date)
    on conflict (usuario_id) do update set proveedor = 'puntos', pagado_hasta = excluded.pagado_hasta,
      cancelada_at = null, motivo_cancelacion = null, updated_at = now()`;
  await abrirHasta(db, usuarioId, sumarDias(pagadoHasta, GRACIA_PREMIUM), `premium:${pago.id}`);
  return pagadoHasta;
};

export type ResultadoMesPremium = "canjeado" | "puntos-insuficientes" | "con-polar" | "reintentar";

/** Canjea un mes de Premium por 1.200 puntos. Antes revisa los atípicos: los puntos congelados no cuentan. */
export const canjearMesPremium = async (db: Db, usuario: { id: string; clerkUserId: string }, hoy = hoyBogota()) => {
  const persona = await leerPersona(db, usuario.id, hoy);
  if (persona.conPolar) return { resultado: "con-polar" as ResultadoMesPremium };
  // El número se lee antes que el saldo: si otro canje entra en medio, el pago choca y no gasta dos veces.
  const n = (await db`select count(*)::int as n from premium_pagos where usuario_id = ${usuario.id} and proveedor = 'puntos'`)[0].n as number;
  await revisarPersona(db, usuario.id);
  const reparto = repartir(PUNTOS_MES_PREMIUM, await leerSaldo(db, usuario.clerkUserId));
  if (!reparto) return { resultado: "puntos-insuficientes" as ResultadoMesPremium };
  const hasta = await sumarMes(db, usuario.id, {
    id: `puntos:${usuario.id}:${n + 1}`, proveedor: "puntos", monto: PUNTOS_MES_PREMIUM,
    invitacion: reparto.invitacion, aprendizaje: reparto.aprendizaje, redes: reparto.redes,
  }, persona.vigente, hoy);
  return hasta ? { resultado: "canjeado" as ResultadoMesPremium, hasta } : { resultado: "reintentar" as ResultadoMesPremium };
};

export type ResultadoMesGratis = "reclamado" | "ya-reclamado" | "faltan-invitados" | "con-polar";

/** El mes gratis por 16 invitados reales en el mes calendario, una vez por mes. */
export const reclamarMesGratis = async (db: Db, usuario: { id: string; clerkUserId: string }, hoy = hoyBogota()) => {
  const persona = await leerPersona(db, usuario.id, hoy);
  if (persona.conPolar) return { resultado: "con-polar" as ResultadoMesGratis };
  const mes = mesDe(hoy);
  if ((await db`select 1 from premium_pagos where id = ${idMesGratis(usuario.id, mes)}`).length) return { resultado: "ya-reclamado" as ResultadoMesGratis };
  await revisarPersona(db, usuario.id);
  if ((await invitadosDelMes(db, usuario.id, mes)) < INVITADOS_MES_GRATIS) return { resultado: "faltan-invitados" as ResultadoMesGratis };
  let invitacion = 0;
  if (MES_INVITADOS_GASTA_PUNTOS) {
    const saldo = await leerSaldo(db, usuario.clerkUserId);
    if (saldo.invitacion < PUNTOS_MES_PREMIUM) return { resultado: "faltan-invitados" as ResultadoMesGratis };
    invitacion = PUNTOS_MES_PREMIUM;
  }
  const hasta = await sumarMes(db, usuario.id, {
    id: idMesGratis(usuario.id, mes), proveedor: "invitados", monto: invitacion, invitacion, aprendizaje: 0, redes: 0,
  }, persona.vigente, hoy);
  return hasta ? { resultado: "reclamado" as ResultadoMesGratis, hasta } : { resultado: "ya-reclamado" as ResultadoMesGratis };
};
