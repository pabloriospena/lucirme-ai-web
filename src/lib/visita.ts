// Datos de la visita que los eventos del servidor no pueden saber solos: UTM, desde qué paso se pidió la cuenta
// y si el navegador es del equipo. El middleware los pone y medicion.ts los lee. No lleva datos personales.
import { AsyncLocalStorage } from "node:async_hooks";
import { PRODUCTOS_TEMPORADA } from "./temporada/privado.ts";

export const COOKIE_REGISTRO = "lucirme_registro";
export const COOKIE_INTERNO = "lucirme_interno";

export interface Visita {
  interno?: boolean;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  camino?: string;
  paso?: number;
  /** Código del negocio de Los primeros 10 por cuyo enlace llegó. */
  impulsor?: string;
  /** Moneda que se le muestra a esta visita: COP en Colombia, USD fuera. */
  moneda?: "COP" | "USD";
  /** Puerta por la que entró: ruta, invitación, impulsor o inicio (lib/entrada.ts). */
  puerta?: string;
  /** Producto desde el que se hizo la petición, para saber de dónde sale un registro. */
  producto?: string;
}

const PRODUCTOS_WEB = ["metas", "al-peso", "comparador-proveedores", "arriendo-al-dia", "propuesta-express", "diagnostico-ia", ...PRODUCTOS_TEMPORADA];
export const productoDeRuta = (ruta: string): string | undefined => {
  const partes = ruta.split("/").filter(Boolean);
  const primera = partes[0] === "api" ? partes[1] : partes[0];
  return PRODUCTOS_WEB.find((p) => p === primera);
};

export const visita = new AsyncLocalStorage<Visita>();
