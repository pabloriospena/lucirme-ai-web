// Comparativo de cotizaciones pagado con puntos (Reglas LuciRMe sección 3; Pablo, 23 dic 2026: 1.250 puntos).
// Cada comparativo es un canje aparte en la tabla canjes, con su propio nombre (comparativo-proveedores-usuario-N), así que se
// puede repetir, baja el saldo como cualquier canje y el detector de atípicos lo puede revocar. No abre ningún acceso.
// El reparto es el de todo canje: aprender y redes hasta el 20 % cada uno, con al menos 4 personas invitadas.
// Recibe la conexión como parámetro para poder probarse con una base local.
import type { Db } from "./cuenta-datos.ts";
import { revisarPersona } from "./atipicos.ts";
import { faltan, hayPuntosRedes, leerSaldo, repartir } from "./puntos.ts";

export const PUNTOS_COMPARATIVO = 1250;
const PREFIJO = "comparativo-proveedores-";

// Todos los canjes de comparativos de la persona, también los devueltos: sirve para no gastar dos veces por un reenvío.
const contar = async (db: Db, usuarioId: string) =>
  (await db`select count(*)::int as n from canjes where usuario_id = ${usuarioId} and contenido_slug like ${`${PREFIJO}%`}`)[0].n as number;

export const leerCanjeComparativo = async (db: Db, usuario: { id: string; clerkUserId: string }) => {
  if (!(await hayPuntosRedes(db))) return undefined;
  const [saldo, vistos] = await Promise.all([leerSaldo(db, usuario.clerkUserId), contar(db, usuario.id)]);
  return { total: saldo.total, alcanza: repartir(PUNTOS_COMPARATIVO, saldo) !== null, faltan: faltan(PUNTOS_COMPARATIVO, saldo), vistos };
};

export type ResultadoComparativo =
  | { resultado: "canjeado"; numero: number }
  | { resultado: "puntos-insuficientes" | "ya-canjeado" | "reintentar" | "no-disponible" };

/** Gasta los puntos. `vistos` es cuántos comparativos tenía canjeados la persona cuando vio el formulario. */
export const canjearComparativo = async (db: Db, usuario: { id: string; clerkUserId: string }, vistos: number): Promise<ResultadoComparativo> => {
  if (!(await hayPuntosRedes(db))) return { resultado: "no-disponible" };
  // El número se lee antes que el saldo: si otro canje entra en medio, la inserción choca y no gasta.
  const numero = ((await db`select coalesce(max(numero), 0)::int as n from canjes where usuario_id = ${usuario.id}`)[0].n as number) + 1;
  if ((await contar(db, usuario.id)) !== vistos) return { resultado: "ya-canjeado" };
  await revisarPersona(db, usuario.id);
  const r = repartir(PUNTOS_COMPARATIVO, await leerSaldo(db, usuario.clerkUserId));
  if (!r) return { resultado: "puntos-insuficientes" };
  const slug = `${PREFIJO}${usuario.id}-${numero}`;
  await db`insert into contenidos (slug, tipo) values (${slug}, 'herramienta') on conflict (slug) do nothing`;
  const hecho = await db`
    insert into canjes (usuario_id, numero, contenido_slug, puntos_invitacion, puntos_aprendizaje, puntos_redes, puntos_pruebas)
    values (${usuario.id}, ${numero}, ${slug}, ${r.invitacion}, ${r.aprendizaje}, ${r.redes}, ${r.pruebas})
    on conflict do nothing returning numero`;
  return hecho.length ? { resultado: "canjeado", numero } : { resultado: "reintentar" };
};

/** Devuelve los puntos de un comparativo que no quedó registrado o que no se va a hacer. */
export const devolverComparativo = async (db: Db, usuarioId: string, numero: number) => {
  await db`update canjes set revocado_at = now()
    where usuario_id = ${usuarioId} and numero = ${numero} and contenido_slug like ${`${PREFIJO}%`}`;
};
