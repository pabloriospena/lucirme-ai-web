// Pedidos de temporada en la base. Quien arma no tiene cuenta: se reconoce por una llave que queda en su navegador, y en
// la base solo se guarda su huella. El enlace que se manda lleva otro secreto distinto.
import { createHash, randomBytes } from "node:crypto";
import type { Db } from "../cuenta-datos.ts";
import { DIAS_PAGADO, PRODUCTOS, type ClaveProducto } from "./catalogo.ts";

export const secreto = () => randomBytes(16).toString("base64url");
export const huella = (x: string) => createHash("sha256").update(x).digest("hex");
export const esSecreto = (x: unknown): x is string => typeof x === "string" && /^[A-Za-z0-9_-]{22}$/.test(x);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const esId = (x: unknown): x is string => typeof x === "string" && UUID.test(x);

export interface Pedido {
  id: string; producto: ClaveProducto; token: string; duenio: string; email: string;
  datos: any; fotos: number; estado: "sin-pagar" | "pagado" | "revertido"; centavos: number;
  creado_at: string; pagado_at: string | null;
}

export const hayTemporada = async (db: Db) => Boolean((await db`select to_regclass('temporada_pedidos') is not null as hay`)[0]?.hay);

export const crearPedido = async (db: Db, p: { producto: ClaveProducto; email: string; datos: object; fotos: number }) => {
  const llave = secreto();
  const [fila] = await db`insert into temporada_pedidos (producto, token, duenio, email, datos, fotos)
    values (${p.producto}, ${secreto()}, ${huella(llave)}, ${p.email}, ${JSON.stringify(p.datos)}, ${p.fotos}) returning *`;
  return { pedido: fila as Pedido, llave };
};

export const pedidoPorId = async (db: Db, id: string): Promise<Pedido | undefined> =>
  esId(id) ? ((await db`select * from temporada_pedidos where id = ${id}`)[0] as Pedido | undefined) : undefined;

export const pedidoPorToken = async (db: Db, token: string): Promise<Pedido | undefined> =>
  esSecreto(token) ? ((await db`select * from temporada_pedidos where token = ${token}`)[0] as Pedido | undefined) : undefined;

/** Lo que se ve con el enlace: pagado y dentro del año. */
export const vigente = (p: Pedido | undefined, ahora = Date.now()): p is Pedido =>
  Boolean(p && p.estado === "pagado" && p.pagado_at && ahora - new Date(p.pagado_at).getTime() < DIAS_PAGADO * 86_400_000);

export const marcarPagado = async (db: Db, id: string, transaccion: string, centavos: number) =>
  (await db`update temporada_pedidos set estado = 'pagado', transaccion = ${transaccion}, centavos = ${centavos}, pagado_at = now()
    where id = ${id} and estado = 'sin-pagar' returning id`).length > 0;

export const marcarRevertido = async (db: Db, transaccion: string) => {
  await db`update temporada_pedidos set estado = 'revertido' where transaccion = ${transaccion}`;
};

/** Pedidos para borrar: los que nunca se pagaron y los que ya cumplieron su año. Pocos por vez. */
export const vencidos = async (db: Db, ahora = Date.now(), tope = 5): Promise<Pedido[]> => {
  const salen: Pedido[] = [];
  for (const [producto, p] of Object.entries(PRODUCTOS)) {
    const sinPago = new Date(ahora - p.diasSinPago * 86_400_000).toISOString();
    const pagado = new Date(ahora - (DIAS_PAGADO + 30) * 86_400_000).toISOString();
    salen.push(...((await db`select * from temporada_pedidos where producto = ${producto}
      and ((estado = 'sin-pagar' and creado_at < ${sinPago}) or (estado = 'pagado' and pagado_at < ${pagado}))
      limit ${tope}`) as Pedido[]));
  }
  return salen.slice(0, tope);
};

export const borrarPedido = async (db: Db, id: string) => {
  await db`delete from temporada_pedidos where id = ${id}`;
};

// ---------- Lo que suma la familia ----------
export interface Aporte { id: string; pedido_id: string; clave: string; datos: { nombre: string; mensaje: string; acepta: string }; foto: boolean }

export const pedidoPorInvitacion = async (db: Db, invita: string): Promise<Pedido | undefined> =>
  esSecreto(invita) ? ((await db`select * from temporada_pedidos where datos->>'invita' = ${invita}`)[0] as Pedido | undefined) : undefined;

export const aportesDe = async (db: Db, pedidoId: string) =>
  (await db`select * from temporada_aportes where pedido_id = ${pedidoId} order by creado_at, id`) as Aporte[];

export const sumarAporte = async (db: Db, pedidoId: string, clave: string, datos: object, foto: boolean, tope: number) =>
  (await db`insert into temporada_aportes (pedido_id, clave, datos, foto)
    select ${pedidoId}, ${clave}, ${JSON.stringify(datos)}, ${foto}
    where (select count(*) from temporada_aportes where pedido_id = ${pedidoId}) < ${tope} returning id`).length > 0;

export const quitarAporte = async (db: Db, pedidoId: string, clave: string) =>
  (await db`delete from temporada_aportes where pedido_id = ${pedidoId} and clave = ${clave} returning foto`) as { foto: boolean }[];

// ---------- Amigo secreto ----------
export interface Persona { clave: string; datos: { orden: number; nombre: string; da: string; deseos: string; abierto?: boolean } }

export const personasDe = async (db: Db, pedidoId: string) =>
  ((await aportesDe(db, pedidoId)) as unknown as Persona[]).sort((a, b) => a.datos.orden - b.datos.orden);

/** El papelito de una persona: solo existe si el grupo está pagado. */
export const participante = async (db: Db, clave: string) => {
  if (!esSecreto(clave)) return undefined;
  const [fila] = await db`select pedido_id from temporada_aportes where clave = ${clave}`;
  const pedido = fila ? await pedidoPorId(db, String(fila.pedido_id)) : undefined;
  if (!vigente(pedido)) return undefined;
  const personas = await personasDe(db, pedido.id);
  const yo = personas.find((x) => x.clave === clave);
  const para = yo && personas.find((x) => x.clave === yo.datos.da);
  return yo && para ? { pedido, yo, para } : undefined;
};

export const guardarDeseos = async (db: Db, clave: string, deseos: string) => {
  await db`update temporada_aportes set datos = datos || ${JSON.stringify({ deseos })}::jsonb where clave = ${clave}`;
};
export const marcarAbierto = async (db: Db, clave: string) => {
  await db`update temporada_aportes set datos = datos || ${JSON.stringify({ abierto: true })}::jsonb where clave = ${clave}`;
};

// ---------- Kit de campaña ----------
/** Aparta una versión antes de llamar a la IA, para que dos toques no gasten dos. Se libera sola a los 2 minutos. */
export const tomarGeneracion = async (db: Db, id: string, tope: number, ahora = Date.now()) =>
  (await db`update temporada_pedidos set datos = datos || jsonb_build_object('escribiendo', ${ahora}::bigint)
    where id = ${id} and coalesce((datos->>'versiones')::int, 0) < ${tope}
    and coalesce((datos->>'escribiendo')::bigint, 0) < ${ahora - 120_000} returning id`).length > 0;

export const anotarKit = async (db: Db, id: string, kit: unknown) => {
  if (kit) {
    await db`update temporada_pedidos set datos = datos || jsonb_build_object('escribiendo', 0, 'kit', ${JSON.stringify(kit)}::jsonb,
      'versiones', coalesce((datos->>'versiones')::int, 0) + 1) where id = ${id}`;
  } else {
    await db`update temporada_pedidos set datos = datos || jsonb_build_object('escribiendo', 0) where id = ${id}`;
  }
};

// ---------- La llave en el navegador ----------
export const COOKIE_MIS = "temporada_mis";
const MAX_MIS = 12;

export const leerMis = (valor: string | undefined): { id: string; llave: string }[] =>
  String(valor ?? "").split("|").map((x) => x.split(":")).filter(([id, llave]) => esId(id) && esSecreto(llave))
    .map(([id, llave]) => ({ id, llave })).slice(0, MAX_MIS);

export const sumarMis = (valor: string | undefined, id: string, llave: string) =>
  [{ id, llave }, ...leerMis(valor).filter((x) => x.id !== id)].slice(0, MAX_MIS).map((x) => `${x.id}:${x.llave}`).join("|");

/** El pedido, solo si este navegador tiene su llave. */
export const pedidoMio = async (db: Db, valor: string | undefined, id: string) => {
  const mio = leerMis(valor).find((x) => x.id === id);
  const p = mio ? await pedidoPorId(db, id) : undefined;
  return p && p.duenio === huella(mio!.llave) ? p : undefined;
};

export const misPedidos = async (db: Db, valor: string | undefined, producto: ClaveProducto) => {
  const salen: Pedido[] = [];
  for (const x of leerMis(valor)) {
    const p = await pedidoPorId(db, x.id);
    if (p && p.producto === producto && p.duenio === huella(x.llave)) salen.push(p);
  }
  return salen;
};
