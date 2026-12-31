// Qué se puede entregar hoy en la web. Es el interruptor de venta de cada producto de pago.
// Un slug entra aquí solo cuando su contenido está cargado en producción (contenido_pago, o el archivo en Blob) y Pablo
// dio su sí para venderlo. Mientras no esté, la web no lo vende y pide el correo para avisar. Nada se vende por Hotmart
// (Reglas LuciRMe sección 3). En vista previa todo se ve como en venta, para revisar las pantallas. El administrador
// puede comprarlo en producción por el enlace directo de /api/pagos/comprar, para la compra de prueba.
export const CON_CONTENIDO = ["ruta-claude-tramo-pago", "kit-evidencia", "ebook-pm", "atajos-ia", "atajos-visuales", "bot-presentaciones", "plan-carrera-8-semanas", "ruta-product-paso-0", "curso-presentaciones", "proyectos-listos", "cifras-con-ia"];

export const enVistaPrevia = () => typeof process !== "undefined" && process.env.VERCEL_ENV === "preview";

export const entregable = (slug: string) => enVistaPrevia() || CON_CONTENIDO.includes(slug);

export const SLUG_CURSO = "curso-presentaciones";
/** Las dos guías de las sesiones de Pablo, solo de Premium (31 dic 2026). */
export const GUIAS_PREMIUM = ["proyectos-listos", "cifras-con-ia"];
/** Solo de Premium, nunca sueltos, esté o no cargado su contenido: el curso de presentaciones (Reglas sección 3, 21 dic 2026) y GUIAS_PREMIUM. */
export const soloPremium = (slug: string) => slug === SLUG_CURSO || GUIAS_PREMIUM.includes(slug);
