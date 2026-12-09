// Puntos y canje (Reglas LuciRMe sección 3, aprobado por Pablo el 8 dic 2026). Reemplaza el número de invitaciones.
// Se ganan invitando (referidos) y aprendiendo (avance_eventos). Canjear gasta puntos; no se compran ni vencen.
// Recibe la conexión como parámetro para poder probarse con una base local.
import { PRECIOS } from "../data/precios.ts";
import type { Db } from "./cuenta-datos.ts";
import { PRODUCTOS } from "./pagos/productos.ts";

export const PUNTOS_POR_INVITADO = 100;
const PUNTOS_POR_USD = 100;
const USD_COMPLETOS = 5;
const PARTE_DEL_RESTO = 0.2;
const TOPE_APRENDIZAJE = 0.2;

/** Se pone en true cuando Pablo apruebe encender el canje. En vista previa no hace falta. */
export const CANJE_ACTIVO = false;
export const canjeDisponible = () => CANJE_ACTIVO || process.env.VERCEL_ENV === "preview";

/** Lo que se puede canjear completo con puntos. Lo que cuesta más de 5 USD espera el pago parcial. */
export const CANJEABLES = ["ruta-claude-tramo-pago", "atajos-ia", "atajos-visuales"];

/** Puntos que cubren un precio y lo que queda por pagar en dinero. En centavos para no arrastrar decimales. */
export const cotizar = (precioUsd: number) => {
  const precio = Math.round(precioUsd * 100);
  const tope = USD_COMPLETOS * 100;
  const cubre = Math.min(precio, tope) + Math.round(Math.max(0, precio - tope) * PARTE_DEL_RESTO);
  return { puntos: Math.round((cubre * PUNTOS_POR_USD) / 100), pagaUsd: (precio - cubre) / 100 };
};

/** Puntos que cuesta un contenido canjeable, o undefined si todavía no se puede canjear. */
export const costoDe = (slug: string): number | undefined => {
  if (!CANJEABLES.includes(slug) || !Object.hasOwn(PRECIOS, slug)) return undefined;
  const c = cotizar(PRECIOS[slug].valor);
  return c.pagaUsd === 0 ? c.puntos : undefined;
};

export interface Saldo {
  invitados: number;
  invitacion: number;
  aprendizaje: number;
  total: number;
}
export const SIN_SALDO: Saldo = { invitados: 0, invitacion: 0, aprendizaje: 0, total: 0 };

/** Cuánto sale de cada origen. Usa primero lo aprendido, hasta el 20 % del canje. null si no alcanza. */
export const repartir = (costo: number, saldo: Pick<Saldo, "invitacion" | "aprendizaje">) => {
  const aprendizaje = Math.min(saldo.aprendizaje, Math.floor(costo * TOPE_APRENDIZAJE));
  const invitacion = costo - aprendizaje;
  return invitacion <= saldo.invitacion ? { invitacion, aprendizaje } : null;
};

/** Puntos de invitación que faltan para poder canjear. */
export const faltan = (costo: number, saldo: Pick<Saldo, "invitacion" | "aprendizaje">) =>
  Math.max(0, costo - Math.min(saldo.aprendizaje, Math.floor(costo * TOPE_APRENDIZAJE)) - saldo.invitacion);

// La tabla de canjes puede no estar todavía en una base: sin ella no se ha gastado nada.
export const hayCanjes = async (db: Db) => (await db`select to_regclass('canjes') is not null as hay`)[0]?.hay === true;

export const leerSaldo = async (db: Db, clerkUserId: string): Promise<Saldo> => {
  const [inv, apr, gas] = await Promise.all([
    db`select count(*)::int as n from referidos r join usuarios u on u.id = r.aliado_id where u.clerk_user_id = ${clerkUserId}`,
    db`select coalesce(sum(a.puntos), 0)::int as n from avance_eventos a join usuarios u on u.id = a.usuario_id where u.clerk_user_id = ${clerkUserId}`,
    hayCanjes(db).then((hay) => hay
      ? db`select coalesce(sum(c.puntos_invitacion), 0)::int as invitacion, coalesce(sum(c.puntos_aprendizaje), 0)::int as aprendizaje
           from canjes c join usuarios u on u.id = c.usuario_id where u.clerk_user_id = ${clerkUserId}`
      : []),
  ]);
  const invitados = (inv[0]?.n as number) ?? 0;
  // Si un invitado borra su cuenta después de un canje, el saldo no baja de cero.
  const invitacion = Math.max(0, invitados * PUNTOS_POR_INVITADO - ((gas[0]?.invitacion as number) ?? 0));
  const aprendizaje = Math.max(0, ((apr[0]?.n as number) ?? 0) - ((gas[0]?.aprendizaje as number) ?? 0));
  return { invitados, invitacion, aprendizaje, total: invitacion + aprendizaje };
};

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
 * Gasta los puntos y abre el acceso en una sola instrucción. El acceso queda con origen 'invitacion'.
 * soloPublicado es false únicamente en vista previa, para probar con contenido sin publicar.
 */
export const canjear = async (db: Db, usuario: { id: string; clerkUserId: string }, slug: string, soloPublicado = true): Promise<ResultadoCanje> => {
  const costo = costoDe(slug);
  if (costo === undefined) return "no-canjeable";
  // No se cobran puntos por algo que no se puede entregar.
  const contenido = await db`select publicado from contenido_pago where slug = ${slug}`;
  if (!contenido[0] || (soloPublicado && !contenido[0].publicado)) return "sin-contenido";
  const acceso = await db`
    select 1 from derechos where usuario_id = ${usuario.id} and contenido_slug = ${slug} and (hasta is null or hasta > now()) limit 1`;
  if (acceso[0]) return "ya-lo-tienes";
  // El número se lee antes que el saldo: si otro canje entra en medio, la inserción choca y no gasta.
  const previos = await db`select coalesce(max(numero), 0)::int as n from canjes where usuario_id = ${usuario.id}`;
  const [saldo, apartado] = await Promise.all([leerSaldo(db, usuario.clerkUserId), reservado(db, usuario.clerkUserId)]);
  // Lo apartado por un pago parcial en curso no se puede gastar en otro canje.
  const reparto = repartir(costo, {
    invitacion: Math.max(0, saldo.invitacion - apartado.invitacion),
    aprendizaje: Math.max(0, saldo.aprendizaje - apartado.aprendizaje),
  });
  if (!reparto) return "puntos-insuficientes";
  await db`insert into contenidos (slug, tipo) values (${slug}, 'guia') on conflict (slug) do nothing`;
  const hecho = await db`
    with canje as (
      insert into canjes (usuario_id, numero, contenido_slug, puntos_invitacion, puntos_aprendizaje)
      values (${usuario.id}, ${(previos[0].n as number) + 1}, ${slug}, ${reparto.invitacion}, ${reparto.aprendizaje})
      on conflict do nothing
      returning usuario_id, contenido_slug
    )
    insert into derechos (usuario_id, contenido_slug, origen, referencia_externa)
    select usuario_id, contenido_slug, 'invitacion', 'canje' from canje
    on conflict (usuario_id, contenido_slug, origen) do update set hasta = null, referencia_externa = excluded.referencia_externa
    returning contenido_slug`;
  return hecho.length ? "canjeado" : "reintentar";
};

// ---- Pago parcial: puntos más dinero (se cobra con Wompi) ----

/** Cuánto dura una reserva de puntos mientras la persona paga. */
export const MINUTOS_RESERVA = 60;

/** Lo que cuesta en puntos y en dinero un producto que no se cubre completo con puntos. */
export const parcialDe = (slug: string) => {
  if (!Object.hasOwn(PRODUCTOS.wompi, slug) || !Object.hasOwn(PRECIOS, slug)) return undefined;
  const precio = PRECIOS[slug].valor;
  const c = cotizar(precio);
  return c.pagaUsd > 0 ? { puntos: c.puntos, pagaUsd: c.pagaUsd, fraccion: c.pagaUsd / precio } : undefined;
};

const hayReservas = async (db: Db) => (await db`select to_regclass('canje_reservas') is not null as hay`)[0]?.hay === true;

/** Puntos apartados por cobros que todavía pueden completarse. */
export const reservado = async (db: Db, clerkUserId: string) => {
  if (!(await hayReservas(db))) return { invitacion: 0, aprendizaje: 0 };
  const f = await db`
    select coalesce(sum(r.puntos_invitacion), 0)::int as invitacion, coalesce(sum(r.puntos_aprendizaje), 0)::int as aprendizaje
    from canje_reservas r join usuarios u on u.id = r.usuario_id
    where u.clerk_user_id = ${clerkUserId} and r.created_at > now() - make_interval(mins => ${MINUTOS_RESERVA})`;
  return { invitacion: (f[0]?.invitacion as number) ?? 0, aprendizaje: (f[0]?.aprendizaje as number) ?? 0 };
};

/**
 * Aparta los puntos de un pago parcial. Devuelve null si no alcanzan. Una reserva anterior del mismo
 * contenido se cambia por la nueva, para que reintentar el pago no cuente dos veces.
 */
export const reservar = async (db: Db, usuario: { id: string; clerkUserId: string }, slug: string, referencia: string, montoCentavos: number) => {
  const parcial = parcialDe(slug);
  if (!parcial || !(await hayReservas(db)) || !Number.isInteger(montoCentavos) || montoCentavos <= 0) return null;
  await db`delete from canje_reservas where usuario_id = ${usuario.id} and contenido_slug = ${slug}`;
  const [saldo, apartado] = await Promise.all([leerSaldo(db, usuario.clerkUserId), reservado(db, usuario.clerkUserId)]);
  const reparto = repartir(parcial.puntos, {
    invitacion: Math.max(0, saldo.invitacion - apartado.invitacion),
    aprendizaje: Math.max(0, saldo.aprendizaje - apartado.aprendizaje),
  });
  if (!reparto) return null;
  await db`insert into contenidos (slug, tipo) values (${slug}, 'guia') on conflict (slug) do nothing`;
  await db`
    insert into canje_reservas (referencia, usuario_id, contenido_slug, puntos_invitacion, puntos_aprendizaje, monto_centavos)
    values (${referencia}, ${usuario.id}, ${slug}, ${reparto.invitacion}, ${reparto.aprendizaje}, ${montoCentavos})`;
  return reparto;
};

export const reservaDe = async (db: Db, referencia: string) => {
  if (!(await hayReservas(db))) return undefined;
  const f = await db`select usuario_id, monto_centavos from canje_reservas where referencia = ${referencia}`;
  return f[0] as { usuario_id: string; monto_centavos: number } | undefined;
};

/** El pago llegó aprobado: la reserva pasa a ser un canje. Repetir el aviso no gasta de nuevo. */
export const consumirReserva = async (db: Db, referencia: string) => {
  if (!(await hayReservas(db)) || !(await hayCanjes(db))) return false;
  const f = await db`
    with r as (delete from canje_reservas where referencia = ${referencia} returning *)
    insert into canjes (usuario_id, numero, contenido_slug, puntos_invitacion, puntos_aprendizaje, referencia)
    select r.usuario_id, coalesce((select max(numero) from canjes c where c.usuario_id = r.usuario_id), 0) + 1,
           r.contenido_slug, r.puntos_invitacion, r.puntos_aprendizaje, r.referencia
    from r on conflict do nothing returning 1`;
  return f.length > 0;
};

/** El pago se devolvió: los puntos vuelven a la persona. */
export const devolverCanje = async (db: Db, referencia: string) => {
  if (!(await hayCanjes(db))) return;
  await db`delete from canjes where referencia = ${referencia}`;
};
