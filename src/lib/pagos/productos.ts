// Qué abre cada producto, por proveedor. Los ids no son secretos. Pablo los pasa cuando cree el producto.
// Mientras una lista esté vacía, los avisos de compra se reciben pero no abren nada.
export interface Producto {
  slug: string;
  tipo: "guia" | "clase" | "curso" | "ruta" | "herramienta";
}

export const PRODUCTOS: Record<string, Record<string, Producto>> = {
  hotmart: {
    // "1234567": { slug: "ruta-claude-tramo-pago", tipo: "ruta" },
  },
  polar: {
    // "id del producto en Polar": { slug: "ruta-claude-tramo-pago", tipo: "ruta" },
  },
  // Wompi no tiene ids de producto: la clave es el slug que va en la referencia del cobro.
  // Cobro directo (Pablo, 7 dic 2026): Bot, Curso, Atajos de IA, Atajos visuales y Claude 5 a 7. El ebook sigue en Hotmart.
  wompi: {
    "ruta-claude-tramo-pago": { slug: "ruta-claude-tramo-pago", tipo: "ruta" },
    "bot-presentaciones": { slug: "bot-presentaciones", tipo: "herramienta" },
    "curso-presentaciones": { slug: "curso-presentaciones", tipo: "curso" },
    "atajos-ia": { slug: "atajos-ia", tipo: "guia" },
    "atajos-visuales": { slug: "atajos-visuales", tipo: "guia" },
  },
};

/** Con qué se cobra hoy. url vacía: el botón de pago queda inactivo. No se inventa. */
export const COBRO_ACTUAL = { nombre: "Hotmart", url: "" };
