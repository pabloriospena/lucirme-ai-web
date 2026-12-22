// Camino completo en pago único (Reglas LuciRMe sección 3 y Mapa de caminos, Pablo, 21 dic 2026).
// Cada camino de pago se compra una sola vez y además entra en Premium. Claude (Pasos 5 a 7) y Evidencia (Kit) ya se venden
// así en sus propias páginas. Aquí van los demás y lo que abre cada pago. El precio es el del producto, en precios.ts.
import { entregable } from "./en-venta.ts";

export interface CaminoPago {
  /** Slug del camino en caminos.ts. */
  camino: string;
  /** Slug que se cobra o se canjea. */
  producto: string;
  /** Todo lo que abre ese pago. */
  incluye: { slug: string; titulo: string; url: string }[];
}

export const CAMINOS_PAGO: CaminoPago[] = [
  {
    camino: "presentaciones",
    producto: "bot-presentaciones",
    incluye: [{ slug: "bot-presentaciones", titulo: "Bot de presentaciones", url: "/recursos/bot-presentaciones" }],
  },
  {
    camino: "informacion-y-sintesis",
    producto: "atajos-ia",
    incluye: [
      { slug: "guia-notebooklm", titulo: "Guía de Gemini Notebook completa", url: "/recursos/guia-notebooklm" },
      { slug: "atajos-ia", titulo: "Atajos de IA", url: "/recursos/atajos-ia" },
    ],
  },
  {
    camino: "imagenes-y-videos",
    producto: "atajos-visuales",
    incluye: [{ slug: "atajos-visuales", titulo: "Atajos visuales", url: "/recursos/atajos-visuales" }],
  },
  {
    camino: "carrera-profesional",
    producto: "plan-carrera-8-semanas",
    incluye: [{ slug: "plan-carrera-8-semanas", titulo: "Tu plan de carrera de 8 semanas", url: "/camino/carrera-profesional#camino-completo" }],
  },
  {
    camino: "product-management",
    producto: "ebook-pm",
    incluye: [
      { slug: "ebook-pm", titulo: "Ebook de Product Management", url: "/recursos/ebook-pm" },
      { slug: "ruta-product-paso-0", titulo: "Plantilla de conexión completa", url: "/ruta-product/paso-0/plantilla-conexion" },
    ],
  },
];

/** El camino completo está en venta cuando todo lo que incluye se puede entregar. */
export const caminoEnVenta = (c: CaminoPago) => c.incluye.every((i) => entregable(i.slug));

export const caminoPagoDe = (camino: string) => CAMINOS_PAGO.find((c) => c.camino === camino && caminoEnVenta(c));
export const caminoPagoDeProducto = (producto: string) => CAMINOS_PAGO.find((c) => c.producto === producto && caminoEnVenta(c));

/** Lo que un pago abre además de su propio slug. Se entrega siempre, esté o no en venta, para que nadie quede sin lo suyo. */
export const extrasDe = (producto: string) =>
  CAMINOS_PAGO.find((c) => c.producto === producto)?.incluye.map((i) => i.slug).filter((s) => s !== producto) ?? [];
