// Productos de temporada: precio, fechas de venta y rutas. Sin dependencias, lo usan el servidor y el navegador.
// El cobro es un solo pago en pesos con Wompi. El precio sale de aquí, nunca de la petición.

export interface Producto {
  /** Ruta propia del producto. */
  base: string;
  nombre: string;
  centavos: number;
  /** Ventana de venta, en días de Colombia (AAAA-MM-DD). En la vista previa está siempre abierta. */
  desde: string;
  hasta: string;
  desdeTexto: string;
  hastaTexto: string;
  /** Días que se conserva lo que quedó sin pagar. */
  diasSinPago: number;
}

export const PRODUCTOS = {
  "san-valentin": {
    base: "/san-valentin", nombre: "Regalo de San Valentín", centavos: 1_990_000,
    desde: "2027-01-25", hasta: "2027-02-14", desdeTexto: "25 de enero", hastaTexto: "14 de febrero", diasSinPago: 3,
  },
} satisfies Record<string, Producto>;

export type ClaveProducto = keyof typeof PRODUCTOS;
export const esProducto = (x: unknown): x is ClaveProducto => typeof x === "string" && Object.hasOwn(PRODUCTOS, x);
export const precio = (p: ClaveProducto) => `$${Math.round(PRODUCTOS[p].centavos / 100).toLocaleString("es-CO")}`;

export const venta = (p: ClaveProducto, hoy: string): "antes" | "abierta" | "cerrada" =>
  hoy < PRODUCTOS[p].desde ? "antes" : hoy > PRODUCTOS[p].hasta ? "cerrada" : "abierta";

/** Cuánto dura un enlace pagado. Después se borran los datos y las fotos. */
export const DIAS_PAGADO = 365;
export const MAX_FOTOS = 6;
/** Por foto, ya reducida en el navegador. */
export const MAX_FOTO = 900_000;
/** Todo el envío. Vercel no deja pasar más de 4,5 MB. */
export const MAX_ENVIO = 4_000_000;
