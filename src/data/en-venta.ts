// Qué se puede entregar hoy en la web. Es el interruptor de venta de cada producto de pago.
// Un slug entra aquí solo cuando su contenido está cargado en producción (contenido_pago, o el archivo en Blob) y Pablo
// dio su sí para venderlo. Mientras no esté, la web no lo vende y pide el correo para avisar. Nada se vende por Hotmart
// (Reglas LuciRMe sección 3). En vista previa todo se ve como en venta, para revisar las pantallas. El administrador
// puede comprarlo en producción por el enlace directo de /api/pagos/comprar, para la compra de prueba.
// bot-presentaciones además necesita que Polar y WOMPI_PRECIOS ya cobren 5 USD antes de entrar.
export const CON_CONTENIDO = [
  "ruta-claude-tramo-pago", "kit-evidencia", "ebook-pm",
  "atajos-ia", "atajos-visuales", "bot-presentaciones", "curso-presentaciones", "plan-carrera-8-semanas", "ruta-product-paso-0",
];

export const enVistaPrevia = () => typeof process !== "undefined" && process.env.VERCEL_ENV === "preview";

export const entregable = (slug: string) => enVistaPrevia() || CON_CONTENIDO.includes(slug);

export const SLUG_CURSO = "curso-presentaciones";
/** El curso de presentaciones es solo de Premium (Reglas sección 3, 21 dic 2026), esté o no cargado su contenido. */
export const soloPremium = (slug: string) => slug === SLUG_CURSO;
