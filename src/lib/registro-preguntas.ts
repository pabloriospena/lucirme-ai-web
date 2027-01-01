// Las cinco preguntas de /empezar al crear la cuenta (30 dic 2026). Se pueden saltar y después la persona vuelve a
// donde iba. Si llegó desde un camino, el tema de ese camino aparece ya marcado en la pregunta 2.
import { CAMINOS_POR_TEMA } from "../data/ruta-personas.ts";
import { datosDePaso } from "./paso-info.ts";

/** Solo direcciones de este sitio, para que nadie use la vuelta para mandar a otra web. */
export const vueltaSegura = (pedido: string | null | undefined, porDefecto = "/v2/destino"): string =>
  pedido && pedido.startsWith("/") && !pedido.startsWith("//") && !/[\\\u0000-\u001f]/.test(pedido) ? pedido : porDefecto;

const ruta = (direccion: string) => direccion.split(/[?#]/)[0].replace(/(.)\/+$/, "$1");

/** El camino desde el que se pidió la cuenta: el paso, la portada del camino o una guía que cuelga de un paso. */
export const caminoDeDestino = (destino: string): string | undefined => {
  const p = ruta(destino);
  const paso = datosDePaso(p);
  if (paso) return paso.camino;
  const nuevo = /^\/camino\/([a-z0-9-]+)(\/|$)/.exec(p);
  if (nuevo) return nuevo[1];
  const propia = /^\/ruta-(claude|product|web|evidencia)(\/|$)/.exec(p);
  return propia ? (propia[1] === "product" ? "product-management" : propia[1]) : undefined;
};

/** Si vuelve a un paso, los botones lo dicen. Los de /camino/<slug>/paso-n cuentan aunque lleven a un recurso. */
export const esPaso = (destino: string): boolean => Boolean(datosDePaso(ruta(destino))) || /\/paso-\d(\/|$)/.test(ruta(destino));

/** El tema de la pregunta 2 al que pertenece un camino. Los caminos para cualquier persona no tienen tema. */
export const temaDeCamino = (slug: string | undefined): string | undefined =>
  slug ? Object.keys(CAMINOS_POR_TEMA).find((t) => CAMINOS_POR_TEMA[t].includes(slug)) : undefined;

// Destinos sin camino donde también se pregunta. Los productos, los equipos, el portal y los pagos no se interrumpen.
const GENERALES = ["/", "/recursos", "/v2/destino", "/v2/mi-cuenta", "/entrada"];

/** A dónde va una cuenta recién creada: a las preguntas, o directo si el destino no es de caminos. */
export const urlTrasRegistro = (destino: string): string =>
  caminoDeDestino(destino) || GENERALES.includes(ruta(destino))
    ? `/empezar?registro=1&vuelta=${encodeURIComponent(destino)}`
    : destino;

/** Cuenta creada hace pocos minutos. Cubre la vuelta de Google, que puede llegar a Entrar ya con sesión. */
export const esCuentaNueva = (creada: number | Date | null | undefined, ahora = Date.now()): boolean =>
  Boolean(creada) && ahora - new Date(creada!).getTime() < 15 * 60 * 1000;
