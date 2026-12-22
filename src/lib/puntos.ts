// Puntos y canje (Reglas LuciRMe sección 3, aprobado por Pablo el 8 dic 2026 y ajustado el 9 dic 2026).
// Se ganan invitando (referidos que hicieron su primer paso), aprendiendo (avance_eventos) y por redes (puntos_redes).
// Canjear gasta puntos a precio completo, sin pago parcial. Los puntos no se compran ni vencen.
// Recibe la conexión como parámetro para poder probarse con una base local.
import { PRECIOS } from "../data/precios.ts";
import { CON_CONTENIDO, soloPremium } from "../data/en-venta.ts";
import { extrasDe } from "../data/caminos-pago.ts";
import { ARCHIVOS_PAGO, archivoListo } from "./pagos/archivos-pago.ts";
import type { Db } from "./cuenta-datos.ts";
import { revisarPersona } from "./atipicos.ts";

export const PUNTOS_POR_INVITADO = 100;
export const PUNTOS_POR_USD = 100;
/** Máximo de cada canje que pueden cubrir los puntos de aprender y los de redes. Invitados cubren al menos el 60 %. */
export const TOPE_APRENDIZAJE = 0.2;
export const TOPE_REDES = 0.2;

/** Puntos de redes, una sola vez por acción. Valores propuestos por Claude, ajustables (Reglas sección 3). */
export const PUNTOS_REDES = {
  "seguir-instagram": 20,
  "seguir-tiktok": 20,
  "seguir-facebook": 20,
  "seguir-linkedin": 20,
  "comentar-codigo": 10,
} as const;
export type AccionRedes = keyof typeof PUNTOS_REDES;

/** Encendido el 10 dic 2026 por decisión de Pablo, solo para lo que ya tiene contenido cargado. En vista previa no hace falta. */
export const CANJE_ACTIVO = true;
/** Lo que se puede canjear hoy en producción: lo que ya tiene contenido para entregar (en-venta.ts). */
export const CANJE_ENCENDIDOS = CON_CONTENIDO;
/** Sin slug responde por el canje en general. Con slug responde por ese contenido. */
export const canjeDisponible = (slug?: string) =>
  !(slug && soloPremium(slug)) &&
  (process.env.VERCEL_ENV === "preview" || (CANJE_ACTIVO && (slug === undefined || CANJE_ENCENDIDOS.includes(slug))));

/** Lo que se puede canjear, a precio completo: guías de 5 USD, bot, ebook y curso. Los precios salen de PRECIOS. */
export const CANJEABLES = [
  "ruta-claude-tramo-pago",
  "kit-evidencia",
  "atajos-ia",
  "atajos-visuales",
  "bot-presentaciones",
  "ebook-pm",
  "curso-presentaciones",
  "plan-carrera-8-semanas",
];

/** Puntos que cuesta un precio en USD, a 100 puntos por dólar. En centavos para no arrastrar decimales. */
export const puntosDe = (precioUsd: number) => Math.round((Math.round(precioUsd * 100) * PUNTOS_POR_USD) / 100);

/** Puntos que cuesta un contenido canjeable, o undefined si todavía no se puede canjear. */
export const costoDe = (slug: string): number | undefined =>
  CANJEABLES.includes(slug) && Object.hasOwn(PRECIOS, slug) ? puntosDe(PRECIOS[slug].valor) : undefined;

export interface Saldo {
  /** Personas que crearon su cuenta con el enlace y ya hicieron su primer paso, sin contar las congeladas. */
  invitados: number;
  invitacion: number;
  aprendizaje: number;
  redes: number;
  total: number;
  /** Puntos de invitación y redes que el detector congeló y esperan a Pablo. */
  congelados: number;
}
export const SIN_SALDO: Saldo = { invitados: 0, invitacion: 0, aprendizaje: 0, redes: 0, total: 0, congelados: 0 };

type Origenes = Pick<Saldo, "invitacion" | "aprendizaje" | "redes">;

/** Cuánto sale de cada origen. Usa primero lo aprendido y lo de redes, hasta el 20 % cada uno. null si no alcanza. */
export const repartir = (costo: number, saldo: Origenes) => {
  const aprendizaje = Math.min(saldo.aprendizaje, Math.floor(costo * TOPE_APRENDIZAJE));
  const redes = Math.min(saldo.redes, Math.floor(costo * TOPE_REDES));
  const invitacion = costo - aprendizaje - redes;
  return invitacion <= saldo.invitacion ? { invitacion, aprendizaje, redes } : null;
};

/** Puntos de invitación que faltan para poder canjear. */
export const faltan = (costo: number, saldo: Origenes) =>
  Math.max(
    0,
    costo - Math.min(saldo.aprendizaje, Math.floor(costo * TOPE_APRENDIZAJE)) - Math.min(saldo.redes, Math.floor(costo * TOPE_REDES)) - saldo.invitacion,
  );

// Las tablas pueden no estar todavía en una base: sin ellas no se ha gastado ni congelado nada.
const hayTabla = async (db: Db, nombre: string) => (await db`select to_regclass(${nombre}) is not null as hay`)[0]?.hay === true;
export const hayCanjes = (db: Db) => hayTabla(db, "canjes");
export const hayPuntosRedes = (db: Db) => hayTabla(db, "puntos_redes");
/** Meses de Premium canjeados con puntos (migración 024). Sin ella no se ha gastado nada en Premium. */
export const hayPremiumConPuntos = async (db: Db) =>
  (await db`select exists (select 1 from information_schema.columns where table_name = 'premium_pagos' and column_name = 'puntos_invitacion') as hay`)[0]?.hay === true;

/** Saldo sin recortar a cero: sirve para saber si una revocación dejó canjes sin respaldo. */
export const saldoCrudo = async (db: Db, clerkUserId: string) => {
  const conRedes = await hayPuntosRedes(db);
  const [inv, apr, redes, gas, congelados, premium] = await Promise.all([
    // Una invitación cuenta cuando la persona creó su cuenta y hizo su primer paso (Pablo, 9 dic 2026).
    conRedes
      ? db`select count(*)::int as n from referidos r join usuarios u on u.id = r.aliado_id
           where u.clerk_user_id = ${clerkUserId}
             and exists (select 1 from avance_eventos a where a.usuario_id = r.referido_id and a.tipo = 'paso')
             and not exists (select 1 from puntos_congelados c where c.origen = 'invitacion' and c.referencia = r.referido_id and c.estado <> 'liberado')`
      : db`select count(*)::int as n from referidos r join usuarios u on u.id = r.aliado_id
           where u.clerk_user_id = ${clerkUserId}
             and exists (select 1 from avance_eventos a where a.usuario_id = r.referido_id and a.tipo = 'paso')`,
    db`select coalesce(sum(a.puntos), 0)::int as n from avance_eventos a join usuarios u on u.id = a.usuario_id where u.clerk_user_id = ${clerkUserId}`,
    conRedes
      ? db`select coalesce(sum(p.puntos), 0)::int as n from puntos_redes p join usuarios u on u.id = p.usuario_id
           where u.clerk_user_id = ${clerkUserId}
             and not exists (select 1 from puntos_congelados c where c.origen = 'redes' and c.referencia = p.id and c.estado <> 'liberado')`
      : [],
    hayCanjes(db).then((hay) => !hay ? [] : conRedes
      ? db`select coalesce(sum(c.puntos_invitacion), 0)::int as invitacion, coalesce(sum(c.puntos_aprendizaje), 0)::int as aprendizaje, coalesce(sum(c.puntos_redes), 0)::int as redes
           from canjes c join usuarios u on u.id = c.usuario_id where u.clerk_user_id = ${clerkUserId} and c.revocado_at is null`
      : db`select coalesce(sum(c.puntos_invitacion), 0)::int as invitacion, coalesce(sum(c.puntos_aprendizaje), 0)::int as aprendizaje, 0 as redes
           from canjes c join usuarios u on u.id = c.usuario_id where u.clerk_user_id = ${clerkUserId}`),
    conRedes
      ? db`select (select count(*) from puntos_congelados c join usuarios u on u.id = c.usuario_id
                   where u.clerk_user_id = ${clerkUserId} and c.estado = 'congelado' and c.origen = 'invitacion')::int as invitados,
                  (select coalesce(sum(p.puntos), 0) from puntos_congelados c join puntos_redes p on p.id = c.referencia join usuarios u on u.id = c.usuario_id
                   where u.clerk_user_id = ${clerkUserId} and c.estado = 'congelado' and c.origen = 'redes')::int as redes`
      : [],
    // Meses de Premium con puntos o con el mes de invitados que gastó puntos (Reglas sección 3, 17 dic 2026).
    hayPremiumConPuntos(db).then((hay) => !hay ? [] : db`
      select coalesce(sum(p.puntos_invitacion), 0)::int as invitacion, coalesce(sum(p.puntos_aprendizaje), 0)::int as aprendizaje,
             coalesce(sum(p.puntos_redes), 0)::int as redes
      from premium_pagos p join usuarios u on u.id = p.usuario_id where u.clerk_user_id = ${clerkUserId} and p.revocado_at is null`),
  ]);
  const invitados = (inv[0]?.n as number) ?? 0;
  const gasto = (k: "invitacion" | "aprendizaje" | "redes") => ((gas[0]?.[k] as number) ?? 0) + ((premium[0]?.[k] as number) ?? 0);
  return {
    invitados,
    invitacion: invitados * PUNTOS_POR_INVITADO - gasto("invitacion"),
    aprendizaje: ((apr[0]?.n as number) ?? 0) - gasto("aprendizaje"),
    redes: ((redes[0]?.n as number) ?? 0) - gasto("redes"),
    congelados: ((congelados[0]?.invitados as number) ?? 0) * PUNTOS_POR_INVITADO + ((congelados[0]?.redes as number) ?? 0),
  };
};

export const leerSaldo = async (db: Db, clerkUserId: string): Promise<Saldo> => {
  const c = await saldoCrudo(db, clerkUserId);
  // Si un invitado borra su cuenta después de un canje, el saldo no baja de cero.
  const invitacion = Math.max(0, c.invitacion);
  const aprendizaje = Math.max(0, c.aprendizaje);
  const redes = Math.max(0, c.redes);
  return { invitados: c.invitados, invitacion, aprendizaje, redes, total: invitacion + aprendizaje + redes, congelados: c.congelados };
};

/** Cuántas personas invitadas cuentan hoy para esta persona. */
export const contarInvitadosValidos = async (db: Db, clerkUserId: string) => (await saldoCrudo(db, clerkUserId)).invitados;

export const misCanjes = async (db: Db, clerkUserId: string) => {
  if (!(await hayCanjes(db))) return [];
  const filas = await db`
    select c.contenido_slug as slug, coalesce(p.titulo, c.contenido_slug) as titulo
    from canjes c join usuarios u on u.id = c.usuario_id
    left join contenido_pago p on p.slug = c.contenido_slug
    join derechos d on d.usuario_id = c.usuario_id and d.contenido_slug = c.contenido_slug and d.origen = 'invitacion'
    where u.clerk_user_id = ${clerkUserId} and (d.hasta is null or d.hasta > now())
    order by c.created_at desc`;
  return filas as { slug: string; titulo: string }[];
};

export type ResultadoCanje = "canjeado" | "ya-lo-tienes" | "no-canjeable" | "sin-contenido" | "puntos-insuficientes" | "reintentar";

/**
 * Gasta los puntos y abre el acceso en una sola instrucción, a precio completo.
 * Antes revisa los atípicos: los puntos congelados no cuentan. El acceso queda con origen 'invitacion'.
 * soloPublicado es false únicamente en vista previa, para probar con contenido sin publicar.
 */
export const canjear = async (db: Db, usuario: { id: string; clerkUserId: string }, slug: string, soloPublicado = true): Promise<ResultadoCanje> => {
  const costo = costoDe(slug);
  // Sin la migración 014 no hay dónde guardar de dónde salió cada punto, así que no se canjea.
  if (costo === undefined || !(await hayPuntosRedes(db))) return "no-canjeable";
  // No se cobran puntos por algo que no se puede entregar.
  // El ebook se entrega como archivo y no tiene fila en contenido_pago.
  if (ARCHIVOS_PAGO[slug]) {
    if (!(await archivoListo(slug))) return "sin-contenido";
  } else {
    const contenido = await db`select publicado from contenido_pago where slug = ${slug}`;
    if (!contenido[0] || (soloPublicado && !contenido[0].publicado)) return "sin-contenido";
  }
  const acceso = await db`
    select 1 from derechos where usuario_id = ${usuario.id} and contenido_slug = ${slug} and (hasta is null or hasta > now()) limit 1`;
  if (acceso[0]) return "ya-lo-tienes";
  // El número se lee antes que el saldo: si otro canje entra en medio, la inserción choca y no gasta.
  const previos = await db`select coalesce(max(numero), 0)::int as n from canjes where usuario_id = ${usuario.id}`;
  await revisarPersona(db, usuario.id);
  const reparto = repartir(costo, await leerSaldo(db, usuario.clerkUserId));
  if (!reparto) return "puntos-insuficientes";
  await db`insert into contenidos (slug, tipo) values (${slug}, 'guia') on conflict (slug) do nothing`;
  const hecho = await db`
    with canje as (
      insert into canjes (usuario_id, numero, contenido_slug, puntos_invitacion, puntos_aprendizaje, puntos_redes)
      values (${usuario.id}, ${(previos[0].n as number) + 1}, ${slug}, ${reparto.invitacion}, ${reparto.aprendizaje}, ${reparto.redes})
      on conflict do nothing
      returning usuario_id, contenido_slug
    )
    insert into derechos (usuario_id, contenido_slug, origen, referencia_externa)
    select usuario_id, contenido_slug, 'invitacion', 'canje' from canje
    on conflict (usuario_id, contenido_slug, origen) do update set hasta = null, referencia_externa = excluded.referencia_externa
    returning contenido_slug`;
  if (!hecho.length) return "reintentar";
  // Lo demás que abre el mismo camino (caminos-pago.ts).
  for (const extra of extrasDe(slug)) {
    await db`insert into contenidos (slug, tipo) values (${extra}, 'guia') on conflict (slug) do nothing`;
    await db`
      insert into derechos (usuario_id, contenido_slug, origen, referencia_externa)
      values (${usuario.id}, ${extra}, 'invitacion', 'canje')
      on conflict (usuario_id, contenido_slug, origen) do update set hasta = null, referencia_externa = excluded.referencia_externa`;
  }
  return "canjeado";
};
