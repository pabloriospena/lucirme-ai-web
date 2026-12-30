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
  /** Tarjeta de familia: se guarda sin pagar, otras personas suman mensajes y se paga al final. */
  familia?: boolean;
  /** Amigo secreto. */
  sorteo?: boolean;
}

export const PRODUCTOS = {
  "san-valentin": {
    base: "/san-valentin", nombre: "Regalo de San Valentín", centavos: 1_990_000,
    desde: "2027-01-25", hasta: "2027-02-14", desdeTexto: "25 de enero", hastaTexto: "14 de febrero", diasSinPago: 3,
  },
  "dia-de-la-madre": {
    base: "/dia-de-la-madre", nombre: "Tarjeta para mamá", centavos: 2_490_000, familia: true,
    desde: "2027-04-19", hasta: "2027-05-09", desdeTexto: "19 de abril", hastaTexto: "9 de mayo", diasSinPago: 45,
  },
  "dia-del-padre": {
    base: "/dia-del-padre", nombre: "Tarjeta para papá", centavos: 2_490_000, familia: true,
    desde: "2027-05-31", hasta: "2027-06-20", desdeTexto: "31 de mayo", hastaTexto: "20 de junio", diasSinPago: 45,
  },
  "amigo-secreto": {
    base: "/amigo-secreto", nombre: "Amigo secreto de Amor y Amistad", centavos: 990_000, sorteo: true,
    desde: "2027-08-30", hasta: "2027-09-18", desdeTexto: "30 de agosto", hastaTexto: "18 de septiembre", diasSinPago: 3,
  },
  "amigo-secreto-navidad": {
    base: "/amigo-secreto-navidad", nombre: "Amigo secreto de Navidad", centavos: 990_000, sorteo: true,
    desde: "2027-11-01", hasta: "2027-12-24", desdeTexto: "1 de noviembre", hastaTexto: "24 de diciembre", diasSinPago: 3,
  },
  "kit-campana": {
    base: "/kit-campana", nombre: "Kit de campaña", centavos: 14_990_000,
    desde: "2027-02-01", hasta: "2027-10-24", desdeTexto: "1 de febrero", hastaTexto: "24 de octubre", diasSinPago: 7,
  },
  "nomina-2027": {
    base: "/nomina-2027", nombre: "Nómina 2027", centavos: 3_990_000,
    desde: "2026-12-30", hasta: "2027-12-31", desdeTexto: "30 de diciembre de 2026", hastaTexto: "31 de diciembre de 2027", diasSinPago: 3,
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
export const MAX_APORTES = 12;
/** Por foto, ya reducida en el navegador. */
export const MAX_FOTO = 900_000;
/** Todo el envío. Vercel no deja pasar más de 4,5 MB. */
export const MAX_ENVIO = 4_000_000;
