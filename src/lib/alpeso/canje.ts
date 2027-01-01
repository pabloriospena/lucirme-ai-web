// Un mes de Al Peso pagado con puntos: 625 (Pablo, 1 ene 2027). Abre lo mismo que el mes pagado en pesos.
// Los puntos se gastan como en cualquier pedido (pedido-canje.ts) y el mes queda en servicio_pagos con 0 centavos.
// Con un mes vigente o con Premium Plus no se canjea, así nadie gasta puntos en días que ya tiene.
// Recibe la conexión como parámetro para poder probarse con una base local.
import type { Db } from "../cuenta-datos.ts";
import { canjeDePedido, type ResultadoPedido } from "../pedido-canje.ts";
import { tienePlus } from "../plus-acceso.ts";
import { estadoCuenta, hayAutoservicio } from "../autoservicio/resultados.ts";

export const PUNTOS_MES_ALPESO = 625;
export const PREFIJO_CANJE_ALPESO = "al-peso-mes-";
export const CANJE_ALPESO = canjeDePedido(PREFIJO_CANJE_ALPESO, PUNTOS_MES_ALPESO);

export type ResultadoMesAlPeso = ResultadoPedido["resultado"] | "ya-lo-tienes";

/** `vistos` es cuántos meses canjeados tenía la persona cuando vio el botón: un envío repetido no gasta dos veces. */
export const canjearMesAlPeso = async (
  db: Db, usuario: { id: string; clerkUserId: string }, vistos: number,
): Promise<ResultadoMesAlPeso> => {
  if (!(await hayAutoservicio(db))) return "no-disponible";
  if ((await tienePlus(db, usuario.id)) || (await estadoCuenta(db, usuario.id, "alpeso")).planHasta) return "ya-lo-tienes";
  const r = await CANJE_ALPESO.canjear(db, usuario, vistos);
  if (r.resultado !== "canjeado") return r.resultado;
  const transaccion = `puntos:${PREFIJO_CANJE_ALPESO}${usuario.id}-${r.numero}`;
  try {
    await db`
      insert into servicio_pagos (transaccion, usuario_id, servicio, tipo, centavos, hasta)
      values (${transaccion}, ${usuario.id}, 'alpeso', 'mes', 0, now() + interval '1 month')
      on conflict (transaccion) do nothing`;
  } catch (e) {
    // El mes no quedó abierto: los puntos vuelven.
    await CANJE_ALPESO.devolver(db, usuario.id, r.numero);
    throw e;
  }
  return "canjeado";
};
