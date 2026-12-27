// Puntos en Metas. Propuesta de growth a partir del pedido de Pablo del 27 dic 2026, cifras sin confirmar por él.
// El plan Personal se paga con 450 puntos y la mitad en pesos, o completo con 900 puntos. Son los puntos de siempre,
// con el reparto de todo canje, y cada uso queda en la tabla canjes. Recibe la conexión para probarse con una base local.
import { revisarPersona } from "../atipicos.ts";
import type { Db } from "../cuenta-datos.ts";
import { faltan, hayPuntosRedes, leerSaldo, repartir } from "../puntos.ts";
import { CON_PUNTOS, slugMitad } from "./catalogo.ts";
import { abrirPase } from "./cobro.ts";
import { paseDe } from "./datos.ts";

type Usuario = { id: string; clerkUserId: string };
/** Cuánto duran apartados los puntos de un pago sin terminar. El enlace vence a la hora y la otra es margen para PSE. */
const ESPERA = "2 hours";

/** Devuelve los puntos apartados para pagos que no llegaron. Los pagados ya tienen otro nombre. */
const soltarSinPago = async (db: Db, usuarioId: string, todos: boolean) => {
  await db`update canjes set revocado_at = now()
    where usuario_id = ${usuarioId} and revocado_at is null and contenido_slug like ${slugMitad(usuarioId, "%")}
      and (${todos} or created_at < now() - ${ESPERA}::interval)`;
};

export const leerPuntosMetas = async (db: Db, usuario: Usuario) => {
  if (!(await hayPuntosRedes(db))) return undefined;
  await soltarSinPago(db, usuario.id, false);
  const saldo = await leerSaldo(db, usuario.clerkUserId);
  return { total: saldo.total, faltanMitad: faltan(CON_PUNTOS.mitad, saldo), faltanCompleto: faltan(CON_PUNTOS.completo, saldo) };
};

type Gasto = "listo" | "puntos-insuficientes" | "reintentar" | "no-disponible";
/** Gasta los puntos con el nombre que se le dé. Otro canje en medio hace que no gaste. */
const gastar = async (db: Db, usuario: Usuario, puntos: number, slug: (numero: number) => string): Promise<{ r: Gasto; numero?: number }> => {
  if (!(await hayPuntosRedes(db))) return { r: "no-disponible" };
  const numero = ((await db`select coalesce(max(numero), 0)::int as n from canjes where usuario_id = ${usuario.id}`)[0].n as number) + 1;
  await revisarPersona(db, usuario.id);
  const x = repartir(puntos, await leerSaldo(db, usuario.clerkUserId));
  if (!x) return { r: "puntos-insuficientes" };
  const nombre = slug(numero);
  await db`insert into contenidos (slug, tipo) values (${nombre}, 'herramienta') on conflict (slug) do nothing`;
  const hecho = await db`
    insert into canjes (usuario_id, numero, contenido_slug, puntos_invitacion, puntos_aprendizaje, puntos_redes, puntos_pruebas)
    values (${usuario.id}, ${numero}, ${nombre}, ${x.invitacion}, ${x.aprendizaje}, ${x.redes}, ${x.pruebas})
    on conflict do nothing returning numero`;
  return hecho.length ? { r: "listo", numero } : { r: "reintentar" };
};

/** Aparta los 450 puntos antes de mandar a pagar la otra mitad. `sello` es el final de la referencia de Wompi. */
export const apartarMitad = async (db: Db, usuario: Usuario, sello: string, hoy: string) => {
  if (await paseDe(db, usuario.id, hoy)) return "ya-tienes" as const;
  await soltarSinPago(db, usuario.id, true);
  return (await gastar(db, usuario, CON_PUNTOS.mitad, () => slugMitad(usuario.id, sello))).r;
};

/** El plan Personal completo con puntos, sin pagar nada. */
export const canjearPersonal = async (db: Db, usuario: Usuario, hoy: string) => {
  if (await paseDe(db, usuario.id, hoy)) return "ya-tienes" as const;
  // No libera lo apartado hace poco, porque ese enlace todavía se puede pagar.
  await soltarSinPago(db, usuario.id, false);
  const g = await gastar(db, usuario, CON_PUNTOS.completo, (n) => `metas-completo-${usuario.id}-${n}`);
  if (g.r === "puntos-insuficientes") {
    const [abierto] = await db`select 1 from canjes where usuario_id = ${usuario.id} and revocado_at is null and contenido_slug like ${slugMitad(usuario.id, "%")} limit 1`;
    if (abierto) return "apartados" as const;
  }
  if (g.r !== "listo") return g.r;
  await abrirPase(db, { transaccion: `puntos:${usuario.id}:${g.numero}`, usuarioId: usuario.id, correo: "", plan: "personal", centavos: 0, regalo: false });
  return "listo" as const;
};
