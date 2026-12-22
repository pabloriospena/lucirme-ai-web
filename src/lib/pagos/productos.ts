// Qué abre cada producto, por proveedor. Los ids no son secretos. Pablo los pasa cuando cree el producto.
// Mientras una lista esté vacía, los avisos de compra se reciben pero no abren nada.
export interface Producto {
  slug: string;
  tipo: "guia" | "clase" | "curso" | "ruta" | "herramienta";
  /** "catalogo": abre todo el contenido de pago mientras la suscripción siga activa (Pablo, 9 dic 2026). */
  incluye?: "catalogo";
}

/** Clave de la suscripción en compras. No es un contenido: no tiene página ni fila en contenidos. */
export const SLUG_SUSCRIPCION = "suscripcion-lucirme";

export const PRODUCTOS: Record<string, Record<string, Producto>> = {
  hotmart: {
    // "1234567": { slug: "ruta-claude-tramo-pago", tipo: "ruta" },
  },
  // Ids de los productos creados en Polar el 9 dic 2026 (cuenta aprobada). Mismo contenido que abre Wompi.
  // Sin línea, un producto de Polar recibe el aviso pero no abre nada: Pablo aún no dijo qué abre cada uno.
  polar: {
    "e6d88152-9ba4-4dbd-8a82-50c88a1eff71": { slug: "bot-presentaciones", tipo: "herramienta" },
    "1d0a1f36-a8c9-48d2-819b-d0c2ea17ae1e": { slug: "curso-presentaciones", tipo: "curso" },
    "dd9a2671-e87e-4c15-9cce-ad3cd4817f29": { slug: "atajos-ia", tipo: "guia" },
    "e3d559fa-8f71-43e6-8c00-4623b605cfd1": { slug: "atajos-visuales", tipo: "guia" },
    "f5921559-5599-454d-80c7-d5884873681d": { slug: "ruta-claude-tramo-pago", tipo: "ruta" },
    "23b1cc76-fec4-4062-b63a-c66a8d349ef9": { slug: SLUG_SUSCRIPCION, tipo: "guia", incluye: "catalogo" },
    // Ebook PM Sin Bullshit, 17 USD (Pablo, 14 dic 2026: sale de Hotmart). Se entrega como archivo, ver archivos-pago.ts.
    "44a86c1e-8d60-4cf8-884b-ae3457916c0d": { slug: "ebook-pm", tipo: "guia" },
    // Creados en Polar el 22 dic 2026. Publicar esta lista empieza a vender el Kit de Evidencia en dólares,
    // porque ya está en CON_CONTENIDO.
    "3c216222-7400-421e-a666-892987c75db5": { slug: "plan-carrera-8-semanas", tipo: "guia" },
    "db8e4c8e-7f1f-4507-a69a-172725d4d96f": { slug: "kit-evidencia", tipo: "guia" },
    "313e3fd6-b364-45fe-8f82-2d00b3fce0d5": { slug: "proyectos-listos", tipo: "guia" },
    "018672a1-6219-4774-ad1d-1f6d42fcfd04": { slug: "cifras-con-ia", tipo: "guia" },
    "2aa0fca0-bc11-4d75-b74d-993d0518a152": { slug: "sesion-1a1", tipo: "clase" },
    "87533aae-aeb0-424d-89f4-17dfbc198e29": { slug: "sesiones-pack-4", tipo: "clase" },
    // Sin contenido en la web todavía: Paso 0 plantilla y Guía de NotebookLM.
  },
  // Wompi no tiene ids de producto: la clave es el slug que va en la referencia del cobro.
  // Cobro directo (Pablo, 7 dic 2026): Bot, Curso, Atajos de IA, Atajos visuales y Claude 5 a 7. El ebook sigue en Hotmart.
  wompi: {
    "ruta-claude-tramo-pago": { slug: "ruta-claude-tramo-pago", tipo: "ruta" },
    "bot-presentaciones": { slug: "bot-presentaciones", tipo: "herramienta" },
    "curso-presentaciones": { slug: "curso-presentaciones", tipo: "curso" },
    "atajos-ia": { slug: "atajos-ia", tipo: "guia" },
    "atajos-visuales": { slug: "atajos-visuales", tipo: "guia" },
    "ebook-pm": { slug: "ebook-pm", tipo: "guia" },
    // Camino completo (21 dic 2026). Cada uno necesita su precio en WOMPI_PRECIOS para mostrar el botón, y en Polar
    // su producto, con el id arriba y el enlace en POLAR_ENLACES.
    "kit-evidencia": { slug: "kit-evidencia", tipo: "guia" },
    "plan-carrera-8-semanas": { slug: "plan-carrera-8-semanas", tipo: "guia" },
    // Sesiones en vivo con pago en la web (Pablo, 22 dic 2026). Página /sesion-1-a-1. Sus productos de Polar están arriba.
    "sesion-1a1": { slug: "sesion-1a1", tipo: "clase" },
    "sesiones-pack-4": { slug: "sesiones-pack-4", tipo: "clase" },
    // Borradores nuevos (22 dic 2026). Sus páginas no existen en producción. Sin precio cargado no hay botón de pago.
    "proyectos-listos": { slug: "proyectos-listos", tipo: "guia" },
    "cifras-con-ia": { slug: "cifras-con-ia", tipo: "guia" },
  },
};

/** Con qué se cobra hoy. url vacía: el botón de pago queda inactivo. No se inventa. */
export const COBRO_ACTUAL = { nombre: "Hotmart", url: "" };
