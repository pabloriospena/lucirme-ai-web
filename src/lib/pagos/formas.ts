// Formas reales de abrir un contenido de pago, para mostrarlas antes de pedir la cuenta (Pablo, 10 dic 2026).
// Un pago con dinero cuenta solo si /api/pagos/comprar lo acepta: producto en PRODUCTOS.wompi, cobro encendido y
// llaves o enlace del proveedor. El canje cuenta si está encendido para ese contenido. Nada se escribe a mano.
import { COBRO_DIRECTO_ACTIVO, opcionesDeCobro, type OpcionCobro } from "./cobro.ts";
import { PRODUCTOS } from "./productos.ts";
import { DESBLOQUEO_ACTIVO, SLUG_TRAMO_PAGO } from "../tramo-pago.ts";
import { canjeDisponible } from "../puntos.ts";
import { entregable, soloPremium } from "../../data/en-venta.ts";

export const cobrosDe = (slug: string): OpcionCobro[] => {
  const vistaPrevia = process.env.VERCEL_ENV === "preview" || import.meta.env.DEV;
  const activo = slug === SLUG_TRAMO_PAGO ? DESBLOQUEO_ACTIVO : COBRO_DIRECTO_ACTIVO;
  if (!Object.hasOwn(PRODUCTOS.wompi, slug) || !(activo || vistaPrevia)) return [];
  // No se cobra lo que la web no puede entregar, ni suelto lo que es solo de Premium.
  if (!(vistaPrevia || entregable(slug)) || soloPremium(slug)) return [];
  return opcionesDeCobro(slug);
};

export const formasDeAbrir = (slug: string) => ({ cobros: cobrosDe(slug), canje: canjeDisponible(slug) });

/** Cómo se llama cada forma de pago en la lista que se ve antes de crear la cuenta. */
export const nombreCobro: Record<string, string> = {
  wompi: "En pesos colombianos, con Wompi.",
  polar: "En dólares desde otro país, con Polar.",
};

/**
 * Frase de Cómo se abre con lo que de verdad funciona hoy. precio y puntos ya vienen escritos, por ejemplo 5 USD y 500 puntos.
 * plural para los Pasos 5 a 7 (los abres), singular para un kit (lo abres).
 */
export const fraseComoSeAbre = (slug: string, precio: string, puntos: string, plural = false) => {
  const { cobros, canje } = formasDeAbrir(slug);
  const lo = plural ? "los" : "lo";
  const quedan = plural ? "Quedan en tu cuenta apenas los abres." : "El contenido queda en tu cuenta apenas lo abres.";
  if (cobros.length && canje) return `Pagas ${precio} o ${lo} abres con ${puntos}. ${quedan}`;
  if (canje) return `Hoy ${lo} abres con ${puntos}. El pago de ${precio} abre pronto. ${quedan}`;
  if (cobros.length) return `Pagas ${precio}. ${quedan}`;
  return `Vale${plural ? "n" : ""} ${precio} o ${puntos}. Abre${plural ? "n" : ""} pronto.`;
};
