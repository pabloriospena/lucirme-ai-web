// Lo que cuestan los pasos de pago de los caminos Claude y Evidencia, leído de precios.ts y de las reglas de puntos.
// Aquí no se escribe ningún precio a mano: si cambia en Reglas sección 3, cambia en precios.ts y se ve en todas las páginas.
import { enMoneda, PRECIOS } from "./precios.ts";
import { CANJE_ACTIVO, CANJE_ENCENDIDOS, puntosDe } from "../lib/puntos.ts";
import { DESBLOQUEO_ACTIVO } from "../lib/tramo-pago.ts";

export const SLUG_PASOS_5_A_7_CLAUDE = "ruta-claude-tramo-pago";
export const SLUG_KIT_EVIDENCIA = "kit-evidencia";

/** Precio en la moneda de quien mira, por ejemplo 16.000 COP o 5 USD. */
export const precioDe = (slug: string) => {
  const p = PRECIOS[slug];
  if (!p) throw new Error(`Falta el precio de ${slug} en precios.ts`);
  return enMoneda(p);
};

/** Puntos que cuesta abrirlo, por ejemplo 500 puntos. */
export const puntosDeSlug = (slug: string) => `${puntosDe(PRECIOS[slug].valor)} Luquitas`;

/** El precio y los puntos juntos, por ejemplo 5 USD o 500 puntos. */
export const ofertaDe = (slug: string) => `${precioDe(slug)} o ${puntosDeSlug(slug)}`;

/**
 * Los Pasos 5 a 7 de Claude se abren cuando el cobro o el canje estén encendidos. Se leen los dos interruptores
 * de producción y no el modo de vista previa de Vercel, para que la vista previa muestre lo mismo que verá producción.
 */
export const PASOS_5_A_7_ABIERTOS = DESBLOQUEO_ACTIVO || CANJE_ACTIVO;

/**
 * El Kit de Evidencia se abre con el canje de puntos desde el 10 dic 2026. El cobro con dinero se suma cuando exista su producto
 * en Polar o su precio en Wompi. Mientras tanto, la salida de pago muestra Próximamente.
 */
export const KIT_EVIDENCIA_ABIERTO = CANJE_ACTIVO && CANJE_ENCENDIDOS.includes(SLUG_KIT_EVIDENCIA);
