// Datos de la visita que los eventos del servidor no pueden saber solos: UTM, desde qué paso se pidió la cuenta
// y si el navegador es del equipo. El middleware los pone y medicion.ts los lee. No lleva datos personales.
import { AsyncLocalStorage } from "node:async_hooks";

export const COOKIE_REGISTRO = "lucirme_registro";
export const COOKIE_INTERNO = "lucirme_interno";

export interface Visita {
  interno?: boolean;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  camino?: string;
  paso?: number;
}

export const visita = new AsyncLocalStorage<Visita>();
