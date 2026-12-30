// Lo que cargan las páginas con enlace secreto. Se resuelve en la página para poder responder 404 a tiempo.
import { aportesDe, COOKIE_MIS, pedidoMio, pedidoPorInvitacion, pedidoPorToken, vigente, type Pedido } from "./datos.ts";
import type { ClaveProducto } from "./catalogo.ts";
import { aportesAbiertos, baseLista } from "./servidor.ts";

/** El regalo de un enlace: pagado y vigente, o todavía sin pagar si es el navegador que lo armó. */
export const cargarVer = async (producto: ClaveProducto, token: string, cookie: string | undefined): Promise<string> => {
  const db = await baseLista();
  if (!db) return "";
  const p = await pedidoPorToken(db, token);
  if (!p || p.producto !== producto) return "";
  const publico = vigente(p);
  if (!publico && !(p.estado === "sin-pagar" && (await pedidoMio(db, cookie, p.id)))) return "";
  const foto = (n: string) => `/api/temporada/foto?${publico ? `t=${p.token}` : `id=${p.id}`}&n=${n}`;
  const { para, de, mensaje, cancion, desde } = p.datos;
  const aportes = (await aportesDe(db, p.id)).map((a) => ({ nombre: a.datos.nombre, mensaje: a.datos.mensaje, ...(a.foto && { foto: foto(`a-${a.clave}`) }) }));
  return JSON.stringify({ para, de, mensaje, cancion, desde, aportes, fotos: Array.from({ length: p.fotos }, (_, i) => foto(String(i))) }).replaceAll("<", "\\u003c");
};

export const cargarInvitacion = async (producto: ClaveProducto, invita: string): Promise<Pedido | undefined> => {
  const db = await baseLista();
  const p = db && (await pedidoPorInvitacion(db, invita));
  return p && p.producto === producto && aportesAbiertos(p) ? p : undefined;
};
