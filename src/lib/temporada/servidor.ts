// Lo que comparten las páginas y las rutas de temporada: base lista, ventana de venta, limpieza y cabeceras privadas.
import { enVistaPrevia } from "../../data/en-venta.ts";
import { hayBaseDeDatos, sql } from "../db.ts";
import { hoyColombia } from "../metas/hoy.ts";
import { venta, type ClaveProducto } from "./catalogo.ts";
import { hayCobroTemporada } from "./cobro.ts";
import { borrarPedido, hayTemporada, vencidos } from "./datos.ts";
import { borrarFotos, hayFotos } from "./fotos.ts";

export const baseLista = async () => (hayBaseDeDatos() && (await hayTemporada(sql()).catch(() => false)) ? sql() : undefined);

export const estadoVenta = (p: ClaveProducto) => (enVistaPrevia() ? "abierta" : venta(p, hoyColombia()));

/** En la vista previa no hay llaves de Wompi: el pedido queda pagado sin cobrar, para poder ver la entrega. */
export const sinCobroReal = () => enVistaPrevia() && !hayCobroTemporada();

export const limpiar = async () => {
  const db = await baseLista();
  if (!db) return;
  for (const p of await vencidos(db)) {
    try {
      if (hayFotos()) {
        const aportes = await db`select clave from temporada_aportes where pedido_id = ${p.id} and foto`;
        await borrarFotos(p.id, [...Array.from({ length: p.fotos }, (_, i) => String(i)), ...aportes.map((a: any) => `a-${a.clave}`)]);
      }
      await borrarPedido(db, p.id);
    } catch (e) {
      console.warn("[temporada] No se borró un pedido vencido", e);
    }
  }
};

/** Para páginas con enlaces secretos: fuera de buscadores, sin caché y sin mandar la dirección a terceros. */
export const cabecerasPrivadas = (headers: Headers) => {
  headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  headers.set("Cache-Control", "private, no-store");
  headers.set("Referrer-Policy", "strict-origin");
};
