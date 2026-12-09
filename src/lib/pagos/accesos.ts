// Compras y accesos. No sabe nada de ningún proveedor: solo de eventos ya leídos.
// Nada se borra: una devolución cierra el acceso con la fecha en derechos.hasta.
import type { EventoPago } from "./tipos.ts";
import type { Producto } from "./productos.ts";
import { consumirReserva, devolverCanje, reservaDe } from "../puntos.ts";

type Db = (partes: TemplateStringsArray, ...valores: unknown[]) => Promise<any[]>;

const otorgar = async (db: Db, usuario: string, slug: string, referencia: string) => {
  await db`
    insert into derechos (usuario_id, contenido_slug, origen, referencia_externa)
    values (${usuario}, ${slug}, 'compra', ${referencia})
    on conflict (usuario_id, contenido_slug, origen) do update set hasta = null, referencia_externa = excluded.referencia_externa`;
};

export const aplicarEvento = async (db: Db, proveedor: string, evento: EventoPago, producto: Producto) => {
  const referencia = `${proveedor}:${evento.transaccion}`;
  await db`insert into contenidos (slug, tipo) values (${producto.slug}, ${producto.tipo}) on conflict (slug) do nothing`;

  if (evento.tipo === "revertida") {
    await db`
      insert into compras (proveedor, transaccion, contenido_slug, email, estado)
      values (${proveedor}, ${evento.transaccion}, ${producto.slug}, ${evento.email}, 'revertida')
      on conflict (proveedor, transaccion, contenido_slug) do update set estado = 'revertida', actualizada_at = now()`;
    await db`update derechos set hasta = now() where origen = 'compra' and referencia_externa = ${referencia}`;
    if (evento.referencia) await devolverCanje(db, evento.referencia);
    return "retirado";
  }

  // Pago parcial con puntos: lo pagado tiene que ser exactamente lo que se firmó al reservar los puntos.
  const reserva = evento.referencia ? await reservaDe(db, evento.referencia) : undefined;
  if (reserva && evento.montoCentavos !== reserva.monto_centavos) return "monto-distinto";

  // Un aviso de aprobación que llega tarde no revive una compra devuelta.
  const compra = await db`
    insert into compras (proveedor, transaccion, contenido_slug, email)
    values (${proveedor}, ${evento.transaccion}, ${producto.slug}, ${evento.email})
    on conflict (proveedor, transaccion, contenido_slug) do update set actualizada_at = now()
    returning estado, email`;
  if (compra[0]?.estado === "revertida") return "devuelta-antes";
  // Manda el correo de la primera vez: un aviso repetido con otro correo no abre nada a nadie más.
  const correo = String(compra[0]?.email ?? evento.email).toLowerCase();
  const u = await db`select id from usuarios where lower(email) = ${correo}`;
  for (const f of u) await otorgar(db, f.id as string, producto.slug, referencia);
  // Solo gasta los puntos si la compra es de la misma persona que los reservó.
  if (reserva && evento.referencia && u.some((f) => f.id === reserva.usuario_id)) await consumirReserva(db, evento.referencia);
  return u.length ? "desbloqueado" : "pendiente-de-cuenta";
};

/** Al crear la cuenta: da los accesos de las compras hechas con ese correo. */
export const aplicarComprasPendientes = async (db: Db, usuario: string, email: string) => {
  const filas = await db`
    select proveedor, transaccion, contenido_slug from compras where lower(email) = lower(${email}) and estado = 'aprobada'`;
  for (const f of filas) await otorgar(db, usuario, f.contenido_slug as string, `${f.proveedor}:${f.transaccion}`);
};
