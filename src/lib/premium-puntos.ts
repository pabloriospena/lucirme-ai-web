// Premium con puntos (Reglas LuciRMe sección 3). Un mes cuesta 1.200 puntos, 1,5 veces los 8 USD (Pablo, 17 dic 2026),
// con el mismo reparto de todo canje: aprender y redes hasta el 20 % cada uno y el resto de invitar y probar proyectos,
// con al menos 4 personas invitadas (Pablo, 21 dic 2026).
// El mes por 16 invitados en un mes calendario se quitó (Pablo, 20 dic 2026): 12 invitados ya dan los 1.200 puntos.
// El canje suma un mes por adelantado, como un pago en pesos: desde hoy, o al final del periodo que ya está pagado.
// Con Polar activa no se canjea: Polar ya cobra cada mes.
// Recibe la conexión como parámetro para poder probarse con una base local.
import type { Db } from "./cuenta-datos.ts";
import { revisarPersona } from "./atipicos.ts";
import { faltan, leerSaldo, minimoInvitacion, PUNTOS_POR_INVITADO, repartir, type Saldo } from "./puntos.ts";
import { PUNTOS_POR_PRUEBA } from "../data/pruebas.ts";
import { GRACIA_PREMIUM, abrirHasta, estadoPremium, type ProveedorPremium } from "./premium.ts";
import { leerPlus, SLUG_PLUS } from "./premium-plus.ts";
import { hoyBogota, sumarDias, sumarMeses } from "./pagos-teams.ts";

export const PUNTOS_MES_PREMIUM = 1200;
/** Un mes de Premium Plus (Pablo, 1 ene 2027). Mismo reparto de todo canje. */
export const PUNTOS_MES_PLUS = 1875;

/**
 * El ejemplo de cómo juntar un mes con los proyectos que hay abiertos para probar. Primero los proyectos,
 * hasta donde deja el mínimo de invitados, y lo demás invitando.
 */
export const ejemploMesPremium = (puntosAbiertos: number) => {
  const minimo = minimoInvitacion(PUNTOS_MES_PREMIUM);
  const proyectos = Math.min(Math.floor(puntosAbiertos / PUNTOS_POR_PRUEBA), Math.floor((PUNTOS_MES_PREMIUM - minimo) / PUNTOS_POR_PRUEBA));
  const invitados = Math.ceil((PUNTOS_MES_PREMIUM - proyectos * PUNTOS_POR_PRUEBA) / PUNTOS_POR_INVITADO);
  return { invitados, proyectos };
};

export interface PuntosPremium {
  saldo: Saldo;
  costo: number;
  alcanza: boolean;
  /** Puntos de invitación que faltan para el mes, con el reparto ya aplicado. */
  faltan: number;
  /** Meses ya canjeados con puntos. El formulario lo manda de vuelta para que un segundo envío no gaste dos veces. */
  canjes: number;
  /** Con Polar activa no se canjea: Polar ya cobra cada mes. */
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

const contarCanjes = async (db: Db, usuarioId: string) =>
  (await db`select count(*)::int as n from premium_pagos where usuario_id = ${usuarioId} and proveedor = 'puntos'`)[0].n as number;

export const leerPuntosPremium = async (db: Db, usuario: { id: string; clerkUserId: string }, hoy = hoyBogota()): Promise<PuntosPremium> => {
  const [saldo, canjes, persona] = await Promise.all([
    leerSaldo(db, usuario.clerkUserId),
    contarCanjes(db, usuario.id),
    leerPersona(db, usuario.id, hoy),
  ]);
  return {
    saldo, costo: PUNTOS_MES_PREMIUM, alcanza: repartir(PUNTOS_MES_PREMIUM, saldo) !== null,
    faltan: faltan(PUNTOS_MES_PREMIUM, saldo), canjes, conPolar: persona.conPolar,
  };
};

/**
 * Suma un mes por adelantado desde el último día pagado, o desde hoy. Devuelve el nuevo último día, o null si el pago ya estaba.
 * Con `plus`, las herramientas de Premium Plus se abren en la misma instrucción que gasta los puntos, un mes desde que
 * terminen las que ya tenga, o desde hoy.
 */
const sumarMes = async (
  db: Db, usuarioId: string, pago: { id: string; proveedor: "puntos"; monto: number; invitacion: number; aprendizaje: number; redes: number; pruebas: number },
  vigente: string | undefined, hoy: string, plus = false,
) => {
  const pagadoHasta = sumarDias(sumarMeses(vigente ? sumarDias(vigente, 1) : hoy, 1), -1);
  let nuevo: unknown[];
  if (plus) {
    const actual = await leerPlus(db, usuarioId, hoy);
    const desde = actual && actual.pagadoHasta >= hoy ? sumarDias(actual.pagadoHasta, 1) : hoy;
    const herramientas = sumarDias(sumarDias(sumarMeses(desde, 1), -1), GRACIA_PREMIUM);
    await db`insert into contenidos (slug, tipo) values (${SLUG_PLUS}, 'herramienta') on conflict (slug) do nothing`;
    nuevo = await db`
      with pago as (
        insert into premium_pagos (id, usuario_id, proveedor, meses, monto, moneda, referencia, pagado_hasta,
          puntos_invitacion, puntos_aprendizaje, puntos_redes, puntos_pruebas)
        values (${pago.id}, ${usuarioId}, ${pago.proveedor}, 1, ${pago.monto}, 'PTS', 'puntos-plus', ${pagadoHasta}::date,
          ${pago.invitacion}, ${pago.aprendizaje}, ${pago.redes}, ${pago.pruebas})
        on conflict (id) do nothing returning usuario_id
      )
      insert into derechos (usuario_id, contenido_slug, origen, referencia_externa, hasta)
      select usuario_id, ${SLUG_PLUS}, 'suscripcion', ${`plus:${pago.id}`}, (${herramientas}::date + 1)::timestamp at time zone 'America/Bogota' from pago
      on conflict (usuario_id, contenido_slug, origen) do update set
        hasta = greatest(derechos.hasta, excluded.hasta), referencia_externa = excluded.referencia_externa
      returning contenido_slug`;
  } else {
    nuevo = await db`
      insert into premium_pagos (id, usuario_id, proveedor, meses, monto, moneda, referencia, pagado_hasta,
        puntos_invitacion, puntos_aprendizaje, puntos_redes, puntos_pruebas)
      values (${pago.id}, ${usuarioId}, ${pago.proveedor}, 1, ${pago.monto}, 'PTS', ${pago.proveedor}, ${pagadoHasta}::date,
        ${pago.invitacion}, ${pago.aprendizaje}, ${pago.redes}, ${pago.pruebas})
      on conflict (id) do nothing returning id`;
  }
  if (!nuevo.length) return null;
  await db`
    insert into premium_personas (usuario_id, proveedor, pagado_hasta)
    values (${usuarioId}, 'puntos', ${pagadoHasta}::date)
    on conflict (usuario_id) do update set proveedor = 'puntos', pagado_hasta = excluded.pagado_hasta,
      cancelada_at = null, motivo_cancelacion = null, updated_at = now()`;
  await abrirHasta(db, usuarioId, sumarDias(pagadoHasta, GRACIA_PREMIUM), `premium:${pago.id}`);
  return pagadoHasta;
};

export type ResultadoMesPremium = "canjeado" | "ya-canjeado" | "puntos-insuficientes" | "con-polar" | "reintentar";

const canjearMes = async (
  db: Db, usuario: { id: string; clerkUserId: string }, puntos: number, plus: boolean, hoy: string, vistos?: number,
) => {
  const persona = await leerPersona(db, usuario.id, hoy);
  if (persona.conPolar) return { resultado: "con-polar" as ResultadoMesPremium };
  // El número se lee antes que el saldo: si otro canje entra en medio, el pago choca y no gasta dos veces.
  const n = await contarCanjes(db, usuario.id);
  if (vistos !== undefined && n !== vistos) return { resultado: "ya-canjeado" as ResultadoMesPremium };
  await revisarPersona(db, usuario.id);
  const reparto = repartir(puntos, await leerSaldo(db, usuario.clerkUserId));
  if (!reparto) return { resultado: "puntos-insuficientes" as ResultadoMesPremium };
  const hasta = await sumarMes(db, usuario.id, {
    id: `puntos:${usuario.id}:${n + 1}`, proveedor: "puntos", monto: puntos,
    invitacion: reparto.invitacion, aprendizaje: reparto.aprendizaje, redes: reparto.redes, pruebas: reparto.pruebas,
  }, persona.vigente, hoy, plus);
  if (hasta) return { resultado: "canjeado" as ResultadoMesPremium, hasta, reparto };
  return { resultado: (vistos !== undefined ? "ya-canjeado" : "reintentar") as ResultadoMesPremium };
};

/**
 * Canjea un mes de Premium por 1.200 puntos. Antes revisa los atípicos: los puntos congelados no cuentan.
 * `vistos` es cuántos meses canjeados tenía la persona cuando vio el botón. Si ya hay más, el envío es repetido
 * (doble clic, volver atrás y reenviar) y no gasta otra vez.
 */
export const canjearMesPremium = (db: Db, usuario: { id: string; clerkUserId: string }, hoy = hoyBogota(), vistos?: number) =>
  canjearMes(db, usuario, PUNTOS_MES_PREMIUM, false, hoy, vistos);

/** Un mes de Premium Plus por 1.875 puntos: suma el mes de Premium igual que el canje de arriba y abre las herramientas. */
export const canjearMesPlus = (db: Db, usuario: { id: string; clerkUserId: string }, hoy = hoyBogota(), vistos?: number) =>
  canjearMes(db, usuario, PUNTOS_MES_PLUS, true, hoy, vistos);
