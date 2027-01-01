// Fuente única de precios de productos digitales que muestra la web (decisión de Pablo, 26 nov 2026).
// Cada valor se lee de Reglas LuciRMe sección 3 o de Hotmart. No se escribe a mano en ningún texto.
// Los precios de mentorías, consultorías y B2B no van en la web.
// Si un recurso de pago no tiene precio aquí, la web muestra De pago sin cifra. No se inventa ninguno.
// En Colombia se muestra en pesos y fuera en dólares (Pablo, 1 ene 2027). cop es el precio en pesos de Reglas sección 3,
// el mismo con el que se firma el cobro en Wompi. Sin cop, se muestra en dólares. valor, en dólares, es la base de los puntos.

import { entregable, soloPremium } from "./en-venta.ts";
import { visita } from "../lib/visita.ts";

export interface Precio {
  valor: number;
  moneda: "USD";
  cop?: number;
  fuente: "Reglas sección 3" | "Hotmart" | "Decisión de Pablo, 27 nov 2026";
}

export const PRECIOS: Record<string, Precio> = {
  // Paso 0, plantilla de conexión completa de la Ruta Product (Reglas sección 3).
  "ruta-product-paso-0": { valor: 17, moneda: "USD", cop: 54500, fuente: "Reglas sección 3" },
  // Atajos de IA y Atajos visuales, dichos por Pablo el 27 nov 2026. Falta confirmarlos contra Hotmart.
  "atajos-ia": { valor: 5, moneda: "USD", cop: 16000, fuente: "Decisión de Pablo, 27 nov 2026" },
  "atajos-visuales": { valor: 5, moneda: "USD", cop: 16000, fuente: "Decisión de Pablo, 27 nov 2026" },
  // Ebook PM Sin Bullshit: 17 USD con el 50% de descuento que ya trae el enlace de Hotmart (Pablo, 27 nov 2026). Falta confirmar si 17 es antes o después del descuento.
  // Pasos 5 a 7 del Camino Claude (Reglas sección 3, 7 dic 2026).
  "ruta-claude-tramo-pago": { valor: 5, moneda: "USD", cop: 16000, fuente: "Reglas sección 3" },
  // Kit de Evidencia, Pasos 2 a 4 (Reglas sección 3, 7 dic 2026). Todavía no se puede canjear ni cobrar en la web.
  "kit-evidencia": { valor: 5, moneda: "USD", cop: 16000, fuente: "Reglas sección 3" },
  // Plan de carrera de 8 semanas, Paso 8 de Carrera profesional. Notion, Camino completo. Carrera profesional, 9 dic 2026.
  "plan-carrera-8-semanas": { valor: 5, moneda: "USD", cop: 16000, fuente: "Notion, Carrera profesional 8 pasos, 9 dic 2026" },
  // 5 USD como camino completo (Reglas sección 3, 21 dic 2026). Hasta que la web lo pueda entregar se sigue vendiendo a 8 en Hotmart.
  "bot-presentaciones": { valor: 5, moneda: "USD", cop: 16000, fuente: "Reglas sección 3" },
  "curso-presentaciones": { valor: 35, moneda: "USD", fuente: "Decisión de Pablo, 27 nov 2026" },
  "ebook-pm": { valor: 17, moneda: "USD", cop: 54500, fuente: "Decisión de Pablo, 27 nov 2026" },
};

/** La moneda de quien está mirando: COP en Colombia, USD fuera. Fuera de una visita, USD. */
export const monedaVisita = (): "COP" | "USD" => visita.getStore()?.moneda ?? "USD";

/** El precio escrito en esa moneda, por ejemplo 16.000 COP o 5 USD. */
export const enMoneda = (p: Precio, moneda: "COP" | "USD" = monedaVisita()) =>
  moneda === "COP" && p.cop ? `${p.cop.toLocaleString("es-CO")} COP` : `${p.valor} ${p.moneda}`;

export const textoPrecio = (clave?: string, moneda: "COP" | "USD" = monedaVisita()) => {
  const p = clave ? PRECIOS[clave] : undefined;
  if (clave && soloPremium(clave)) return "Solo en Premium";
  return p ? enMoneda(p, moneda) : undefined;
};
