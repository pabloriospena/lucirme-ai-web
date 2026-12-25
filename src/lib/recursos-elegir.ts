// /recursos, propuesta A (Notion, Web v2 · /recursos que se elija fácil, 23 dic 2026). Una fila por camino.
// Aquí se arma lo que dice cada fila: en qué paso va la persona, por cuál sigue y qué es de pago.
// Pasos, conteos y precios salen de caminos.ts, precios.ts y en-venta.ts. Nada de eso se escribe a mano.
import { esPago, pasosGratis, textoPasosGratis, urlCamino, type Camino, type PasoCamino } from "../data/caminos.ts";
import { CAMINOS_VISIBLES, CAMINO_CLAUDE, CAMINO_EVIDENCIA, CAMINO_WEB } from "../data/caminos-con-ejemplos.ts";
import { ETIQUETAS_CAMINO } from "../data/inicio-chat.ts";
import { entregable, soloPremium } from "../data/en-venta.ts";
import { textoPrecio } from "../data/precios.ts";
import { SLUG_KIT_EVIDENCIA, SLUG_PASOS_5_A_7_CLAUDE } from "../data/oferta-caminos.ts";

// Cómo se llama cada camino en su fila y para quién es. Las cinco primeras etiquetas son las del chat del inicio.
const FILAS: Record<string, { etiqueta: string; paraQuien: string }> = {
  presentaciones: { etiqueta: ETIQUETAS_CAMINO.pres, paraQuien: "Para ti si tienes que presentar algo y las ideas siguen sueltas." },
  "informacion-y-sintesis": { etiqueta: ETIQUETAS_CAMINO.info, paraQuien: "Para ti si te llenas de documentos y reuniones y te cuesta sacar lo importante." },
  [CAMINO_CLAUDE.slug]: { etiqueta: ETIQUETAS_CAMINO.claude, paraQuien: "Para ti si quieres usar Claude desde cero con tus propios documentos." },
  "product-management": { etiqueta: "Trabajar mejor en producto", paraQuien: "Para ti si haces producto y quieres conectar la IA a tus herramientas." },
  [CAMINO_EVIDENCIA.slug]: { etiqueta: ETIQUETAS_CAMINO.evid, paraQuien: "Para ti si haces entrevistas y tienes que decidir con citas." },
  "carrera-profesional": { etiqueta: ETIQUETAS_CAMINO.carrera, paraQuien: "Para ti si buscas trabajo o quieres cambiar." },
  "imagenes-y-videos": { etiqueta: "Crear imágenes y videos", paraQuien: "Para ti si necesitas imágenes o videos y no sabes cómo pedirlos." },
  [CAMINO_WEB.slug]: { etiqueta: "Publicar mi página web", paraQuien: "Para ti si quieres publicar tu página sin saber programar." },
};

/** El número con el que la página del camino llama a ese paso. Claude y Evidencia empiezan en 0.
 *  Product tiene direcciones desde paso-0, pero sus páginas cuentan desde 1. */
export const numeroDePaso = (c: Camino, p: PasoCamino) => {
  if (c.slug === "product-management") return c.pasos.indexOf(p) + 1;
  const enUrl = p.url.match(/\/paso-(\d+)/);
  return enUrl ? Number(enUrl[1]) : c.pasos.indexOf(p) + (c.base ?? 1);
};

// Claude y Evidencia venden varios pasos como un solo producto.
const GRUPOS: Record<string, { producto: string; texto: (precio: string) => string }> = {
  [CAMINO_CLAUDE.slug]: { producto: SLUG_PASOS_5_A_7_CLAUDE, texto: (precio) => `Pasos 5 a 7, ${precio} por los tres.` },
  [CAMINO_EVIDENCIA.slug]: { producto: SLUG_KIT_EVIDENCIA, texto: (precio) => `Pasos 2 a 4 en el Kit de Evidencia, ${precio}.` },
};

const precioOPronto = (slug: string) => (entregable(slug) ? textoPrecio(slug) ?? "Pronto" : "Pronto");

/** Lo de pago de un camino, una línea por producto. Muestra precio solo si hoy se puede entregar. */
export const lineasDePago = (c: Camino): string[] => {
  const pagos = c.pasos.filter(esPago);
  if (!pagos.length) return [];
  const grupo = GRUPOS[c.slug];
  if (grupo) return [grupo.texto(precioOPronto(grupo.producto))];
  // El camino Web junta sus pasos de Premium en una línea.
  if (c.slug === CAMINO_WEB.slug) return [`${pagos.length} pasos más, solo en Premium.`];
  return pagos.map((p) => `${p.titulo}, ${soloPremium(p.slug) ? "solo en Premium" : precioOPronto(p.slug)}.`);
};

export interface FilaCamino {
  slug: string;
  etiqueta: string;
  paraQuien: string;
  camino: string;
  urlCamino: string;
  gratis: string;
  pago: string[];
  estado: "sin-empezar" | "en-curso" | "terminado";
  /** El paso por el que empieza o sigue. No está si ya terminó lo gratis. */
  paso?: { numero: number; titulo: string; url: string };
}

/** Las ocho filas. Con los estados guardados de la persona, los caminos empezados suben. */
export const filasDeRecursos = (estados: Record<string, string> = {}): FilaCamino[] => {
  const filas = CAMINOS_VISIBLES.map((c): FilaCamino => {
    const gratis = pasosGratis(c);
    const aplicados = gratis.filter((p) => estados[p.slug] === "aplicada").length;
    const sigue = gratis.find((p) => estados[p.slug] !== "aplicada" && !p.proximamente);
    return {
      slug: c.slug,
      ...FILAS[c.slug],
      camino: c.titulo,
      urlCamino: urlCamino(c),
      gratis: textoPasosGratis(gratis.length),
      pago: lineasDePago(c),
      estado: !aplicados ? "sin-empezar" : sigue ? "en-curso" : "terminado",
      paso: sigue && { numero: numeroDePaso(c, sigue), titulo: sigue.titulo, url: sigue.url },
    };
  });
  // sort es estable: el resto conserva su orden.
  return filas.sort((a, b) => Number(b.estado === "en-curso") - Number(a.estado === "en-curso"));
};
