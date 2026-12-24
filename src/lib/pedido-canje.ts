// Pedidos de un servicio pagados con puntos (comparativo de proveedores, Propuesta Express).
// Cada pedido es un canje aparte en la tabla canjes, con su propio nombre (prefijo-usuario-N), así que se puede repetir,
// baja el saldo como cualquier canje y el detector de atípicos lo puede revocar. No abre ningún acceso.
// El reparto es el de todo canje: aprender y redes hasta el 20 % cada uno, con un mínimo de personas invitadas.
// Recibe la conexión como parámetro para poder probarse con una base local.
import type { Db } from "./cuenta-datos.ts";
import { revisarPersona } from "./atipicos.ts";
import { faltan, hayPuntosRedes, leerSaldo, repartir } from "./puntos.ts";

export type ResultadoPedido =
  | { resultado: "canjeado"; numero: number }
  | { resultado: "puntos-insuficientes" | "ya-canjeado" | "reintentar" | "no-disponible" };

export const canjeDePedido = (prefijo: string, puntos: number) => {
  // Todos los pedidos de este servicio de la persona, también los devueltos: sirve para no gastar dos veces por un reenvío.
  const contar = async (db: Db, usuarioId: string) =>
    (await db`select count(*)::int as n from canjes where usuario_id = ${usuarioId} and contenido_slug like ${`${prefijo}%`}`)[0].n as number;

  const leer = async (db: Db, usuario: { id: string; clerkUserId: string }) => {
    if (!(await hayPuntosRedes(db))) return undefined;
    const [saldo, vistos] = await Promise.all([leerSaldo(db, usuario.clerkUserId), contar(db, usuario.id)]);
    return { total: saldo.total, alcanza: repartir(puntos, saldo) !== null, faltan: faltan(puntos, saldo), vistos };
  };

  /** Gasta los puntos. `vistos` es cuántos pedidos tenía canjeados la persona cuando vio el formulario. */
  const canjear = async (db: Db, usuario: { id: string; clerkUserId: string }, vistos: number): Promise<ResultadoPedido> => {
    if (!(await hayPuntosRedes(db))) return { resultado: "no-disponible" };
    // El número se lee antes que el saldo: si otro canje entra en medio, la inserción choca y no gasta.
    const numero = ((await db`select coalesce(max(numero), 0)::int as n from canjes where usuario_id = ${usuario.id}`)[0].n as number) + 1;
    if ((await contar(db, usuario.id)) !== vistos) return { resultado: "ya-canjeado" };
    await revisarPersona(db, usuario.id);
    const r = repartir(puntos, await leerSaldo(db, usuario.clerkUserId));
    if (!r) return { resultado: "puntos-insuficientes" };
    const slug = `${prefijo}${usuario.id}-${numero}`;
    await db`insert into contenidos (slug, tipo) values (${slug}, 'herramienta') on conflict (slug) do nothing`;
    const hecho = await db`
      insert into canjes (usuario_id, numero, contenido_slug, puntos_invitacion, puntos_aprendizaje, puntos_redes, puntos_pruebas)
      values (${usuario.id}, ${numero}, ${slug}, ${r.invitacion}, ${r.aprendizaje}, ${r.redes}, ${r.pruebas})
      on conflict do nothing returning numero`;
    return hecho.length ? { resultado: "canjeado", numero } : { resultado: "reintentar" };
  };

  /** Devuelve los puntos de un pedido que no quedó registrado o que no se va a hacer. */
  const devolver = async (db: Db, usuarioId: string, numero: number) => {
    await db`update canjes set revocado_at = now()
      where usuario_id = ${usuarioId} and numero = ${numero} and contenido_slug like ${`${prefijo}%`}`;
  };

  return { puntos, leer, canjear, devolver };
};
