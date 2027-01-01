// Hagámoslo juntos (1 ene 2027, Notion, Product · Qué falta para lanzar LuciRMe). La página vive en /comunidad.
// Los pedidos de qué aprender se guardan en el registro de formularios que ya existe (db/032, lib/funnel.ts), sin
// tablas nuevas, y Pablo los lee en /sesiones/admin. Sin imports de servidor, para poder probarlo solo.
import type { Db } from "./cuenta-datos.ts";

export const RUTA_JUNTOS = "/comunidad";
export const FORMULARIO_PEDIDO = "juntos-pedido";
export const LARGO_PEDIDO = 200;
export const MENSAJE_JUNTOS = "Aquí aprendes IA gratis y pides lo que quieres aprender. Te puede servir.";

/** El pedido en una sola línea y sin pasarse del largo. Vacío si no escribió nada. */
export const limpiarPedido = (v: unknown): string =>
  typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, LARGO_PEDIDO) : "";

export interface Pedido { fecha: string | Date; email: string; pedido: string }

/** Lo último que han pedido, lo más nuevo primero. */
export const leerPedidos = async (db: Db, cuantos = 100): Promise<Pedido[]> =>
  (await db`
    select e.fecha, c.email, e.detalle->>'pedido' as pedido
    from eventos_funnel e join contactos c on c.id = e.contacto_id
    where e.detalle->>'formulario' = ${FORMULARIO_PEDIDO}
    order by e.fecha desc limit ${cuantos}`) as Pedido[];
