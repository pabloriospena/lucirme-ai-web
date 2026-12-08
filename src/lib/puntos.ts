// Puntos y canje (Reglas LuciRMe sección 3, aprobado por Pablo el 8 dic 2026). Reemplaza el número de invitaciones.
// Se ganan invitando (referidos) y aprendiendo (avance_eventos). Canjear gasta puntos; no se compran ni vencen.
// Recibe la conexión como parámetro para poder probarse con una base local.
import { PRECIOS } from "../data/precios.ts";
import type { Db } from "./cuenta-datos.ts";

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
  const reparto = repartir(costo, await leerSaldo(db, usuario.clerkUserId));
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
