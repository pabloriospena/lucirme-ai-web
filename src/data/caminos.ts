// Los cinco caminos de Paso a paso (Web LuciRMe v2). Cada camino ordena recursos que ya existen en recursos.ts
// y cierra con el producto de pago. Los títulos, descripciones, accesos y precios salen de recursos.ts y precios.ts.
// Aquí solo va el orden, el tipo que se muestra, el enlace de pago y los textos propios de cada camino.
// Textos en voz de la web: español neutro, tuteando. Sin precios ni fechas escritos a mano.
import { RUTA_PRODUCTO_DATA } from "./ruta-product.ts";
import { RECURSOS, type Acceso } from "./recursos.ts";
import { textoPrecio } from "./precios.ts";
import { LINKS } from "../lib/constants.js";

export type AccesoPaso = Acceso | "cierre-por-definir";

export interface PasoCamino {
  slug: string;
  tipo: string;
  titulo: string;
  descripcion: string;
  url: string;
  // Versión en pantallas cortas. El camino abre esta y ofrece la guía completa aparte.
  urlCorta?: string;
  acceso: AccesoPaso;
  // Texto del precio leído de precios.ts. Solo en pasos de pago.
  precio?: string;
  hrefPago?: string;
  // En un grupo de pago con dos productos, el que lleva el botón de color. El otro lleva botón secundario.
  principal?: boolean;
  // Paso que todavía no se publica. Se ve como Próximamente y no cuenta como pendiente.
  proximamente?: boolean;
}

export interface Camino {
  slug: string;
  titulo: string;
  trayecto: string;
  enfoque: string;
  pasos: PasoCamino[];
  // Número del primer paso. Claude y Evidencia empiezan en 0, como sus páginas.
  base?: number;
  // Dirección propia, cuando el camino no vive en /camino/[slug].
  url?: string;
  // true cuando sus pasos están abiertos desde el principio y ninguno espera a otro.
  sinBloqueo?: boolean;
}

export const urlCamino = (c: Camino) => c.url ?? `/camino/${c.slug}`;

const recurso = (slug: string) => {
  const r = RECURSOS.find((x) => x.slug === slug);
  if (!r) throw new Error(`Falta el recurso ${slug} en recursos.ts`);
  return r;
};

interface Extra {
  tipo?: string;
  titulo?: string;
  descripcion?: string;
  url?: string;
  hrefPago?: string;
  principal?: boolean;
  urlCorta?: string;
}

const paso = (slug: string, extra: Extra = {}): PasoCamino => {
  const r = recurso(slug);
  return {
    slug,
    tipo: extra.tipo ?? r.formato,
    titulo: extra.titulo ?? r.titulo,
    descripcion: extra.descripcion ?? r.descripcion,
    url: extra.url ?? r.url,
    acceso: r.acceso ?? "gratis",
    precio: r.acceso === "de-pago" ? textoPrecio(r.precio) : undefined,
    hrefPago: extra.hrefPago,
    principal: extra.principal,
    urlCorta: extra.urlCorta,
  };
};

export const CAMINOS: Camino[] = [
  {
    slug: "presentaciones",
    titulo: "Presentaciones",
    trayecto: "De ideas sueltas a una presentación clara",
    enfoque: "Empieza con un método corto y sigue con el bot que ordena tus ideas o con el curso completo.",
    pasos: [
      paso("presentaciones-con-ia"),
      // Decisión de Pablo, 29 nov 2026: el camino de Presentaciones lleva el botón de color al curso y el bot va con botón secundario.
      paso("bot-presentaciones", { hrefPago: LINKS.bot_presentaciones }),
      paso("curso-presentaciones", { tipo: "Curso", hrefPago: LINKS.curso_presentaciones, principal: true }),
    ],
  },
  {
    slug: "informacion-y-sintesis",
    titulo: "Información y síntesis",
    trayecto: "De mucha información a una síntesis útil",
    enfoque: "Estudia e investiga con tus propios documentos, y cierra con prompts listos para el día a día.",
    pasos: [
      paso("guia-notebooklm"),
      paso("guia-deepresearch"),
      paso("atajos-ia", { hrefPago: LINKS.atajos_ia }),
    ],
  },
  {
    // Un solo camino de Product (decisión de Pablo, 4 dic 2026): los cinco pasos de /ruta-product más el ebook.
    // El slug se conserva para el inicio, el índice y Mi cuenta. /camino/product-management redirige.
    slug: "product-management",
    titulo: "Product Management",
    url: "/ruta-product",
    sinBloqueo: true,
    trayecto: "Conecta tus herramientas de producto con IA, paso a paso",
    enfoque: "Un camino por el ciclo de vida de producto, sobre tus procesos reales, con un ebook para ir más a fondo.",
    pasos: [
      ...RUTA_PRODUCTO_DATA.map((p): PasoCamino => ({
        slug: `ruta-product-paso-${Number(p.numero)}`,
        tipo: p.subtituloCategoria,
        titulo: p.titulo.replace(/^Paso \d+ · /, ""),
        descripcion: p.descripcion,
        url: `/ruta-product/paso-${Number(p.numero)}`,
        acceso: "gratis",
        proximamente: p.estado !== "disponible" && !p.entrable,
      })),
      paso("ebook-pm", { tipo: "Ebook", titulo: "Ebook Product Management sin bullshit", hrefPago: LINKS.ebook }),
    ],
  },
  {
    slug: "carrera-profesional",
    titulo: "Carrera profesional",
    trayecto: "De tu CV actual a una búsqueda con plan",
    enfoque: "Mejora tu CV, busca vacantes con un prompt y cierra con un plan de carrera de 8 semanas.",
    pasos: [
      paso("cv-con-ia"),
      paso("job-prompt-ai"),
      // Cierre por definir. Hoy el plan va gratis dentro de la guía de NotebookLM y no hay producto de pago (Pablo, 29 nov 2026).
      {
        slug: "plan-carrera-8-semanas",
        tipo: "Cierre del camino",
        titulo: "Plan de carrera de 8 semanas",
        descripcion: "Hoy va gratis dentro de la guía de NotebookLM.",
        url: "/recursos/guia-notebooklm#carrera",
        acceso: "cierre-por-definir",
      },
    ],
  },
  {
    slug: "imagenes-y-videos",
    titulo: "Imágenes y videos",
    trayecto: "De cero a tus primeras imágenes con IA",
    enfoque: "Crea tu primera imagen y sigue con comandos listos para imágenes y video.",
    pasos: [
      paso("crear-imagenes-ia", { urlCorta: "/v2/paso/crear-imagenes-ia?desde=camino" }),
      paso("atajos-visuales", { tipo: "Guía", hrefPago: LINKS.atajos_visuales }),
    ],
  },
];

export const caminoPorSlug = (slug?: string) => CAMINOS.find((c) => c.slug === slug);

export const esPago = (p: PasoCamino) => p.acceso === "de-pago" || p.acceso === "o-con-invitaciones";

// Avance fácil y rápido (7 dic 2026): en los cinco caminos la barra y el número de pasos cuentan solo lo gratis.
// Lo de pago y el cierre por definir se ven aparte.
export const esGratis = (p: PasoCamino) => !esPago(p) && p.acceso !== "cierre-por-definir";
export const pasosGratis = (c: Camino) => c.pasos.filter(esGratis);
export const textoPasosGratis = (n: number) => (n === 1 ? "1 paso gratis" : `${n} pasos gratis`);

export const conteoCamino = (c: Camino) => {
  const pago = c.pasos.filter(esPago).length;
  const porDefinir = c.pasos.filter((p) => p.acceso === "cierre-por-definir").length;
  const partes = [textoPasosGratis(pasosGratis(c).length)];
  if (pago) partes.push(`${pago} de pago`);
  if (porDefinir) partes.push(`${porDefinir} cierre por definir`);
  return partes.length > 1 ? `${partes.slice(0, -1).join(", ")} y ${partes[partes.length - 1]}` : partes[0];
};

// Texto de cuántos pasos hay y cómo se reparten. El cierre por definir se cuenta aparte.
export const resumenPasos = (c: Camino) => {
  const n = c.pasos.length;
  const pago = c.pasos.filter(esPago).length;
  const porDefinir = c.pasos.filter((p) => p.acceso === "cierre-por-definir").length;
  const gratis = n - pago - porDefinir;
  const partes = [`${gratis} gratis`];
  if (pago) partes.push(`${pago} de pago`);
  if (porDefinir) partes.push(`${porDefinir} cierre por definir`);
  const lista = partes.length > 1 ? `${partes.slice(0, -1).join(", ")} y ${partes[partes.length - 1]}` : partes[0];
  return `${n} pasos, ${lista}`;
};
