// Los cinco caminos de Paso a paso (Web LuciRMe v2). Cada camino ordena recursos que ya existen en recursos.ts
// y cierra con el producto de pago. Los títulos, descripciones, accesos y precios salen de recursos.ts y precios.ts.
// Aquí solo va el orden, el tipo que se muestra, el enlace de pago y los textos propios de cada camino.
// Textos en voz de la web: español neutro, tuteando. Sin precios ni fechas escritos a mano.
import { RUTA_PRODUCTO_DATA } from "./ruta-product.ts";
import { RECURSOS, type Acceso } from "./recursos.ts";
import { textoPrecio } from "./precios.ts";
import { entregable, soloPremium } from "./en-venta.ts";
import { PASOS_PRESENTACIONES, urlPasoPresentaciones } from "./presentaciones-camino.ts";
import { PASOS_IMAGENES, urlPasoImagenes } from "./imagenes-camino.ts";
import { PASOS_INFORMACION, urlPasoInformacion } from "./informacion-camino.ts";
import { PASOS_CARRERA, urlPasoCarrera, SLUG_PLAN_CARRERA } from "./carrera-camino.ts";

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
  // Línea que reemplaza a Próximamente en un paso de pago que aún no abre. Ej. De pago, 5 USD o 500 puntos por los tres.
  notaPago?: string;
  hrefPago?: string;
  // En un grupo de pago con dos productos, el que lleva el botón de color. El otro lleva botón secundario.
  principal?: boolean;
  // Paso que todavía no se publica. Se ve como Próximamente y no cuenta como pendiente.
  proximamente?: boolean;
  // No se vende suelto, se abre con Premium.
  soloPremium?: boolean;
  // Paso de Premium abierto esta semana porque el camino está patrocinado.
  gratisSemana?: boolean;
  // Etiqueta corta que se muestra junto al paso, por ejemplo Gratis o De pago. Solo la usan los caminos con ejemplos.
  etiqueta?: string;
  // Línea corta bajo el título del paso, por ejemplo el plan de Claude que pide.
  nota?: string;
  // Dirección de la vista previa de un paso de pago. Es lo único que se publica de ese paso.
  vistaPrevia?: string;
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
    // Getter: el precio sale en la moneda de cada visita y este archivo se arma una sola vez.
    get precio() { return r.acceso === "de-pago" ? textoPrecio(r.precio) : undefined; },
    hrefPago: soloPremium(slug) ? undefined : extra.hrefPago,
    soloPremium: soloPremium(slug) || undefined,
    principal: extra.principal,
    urlCorta: extra.urlCorta,
  };
};

export const CAMINOS: Camino[] = [
  {
    slug: "presentaciones",
    titulo: "Presentaciones",
    trayecto: "De ideas sueltas a una presentación clara",
    enfoque: "Siete pasos para armar una presentación clara. Si quieres ir más a fondo, el bot ordena tus ideas y el curso te da el método completo.",
    pasos: [
      paso("presentaciones-con-ia"),
      // Pasos 2 a 7 (Notion, Camino completo. Presentaciones, 7 pasos, 9 dic 2026). El Paso 3 es el laboratorio.
      ...PASOS_PRESENTACIONES.map((p): PasoCamino => ({
        slug: p.slug,
        tipo: p.laboratorio ? "Laboratorio" : "Guía",
        titulo: p.titulo,
        descripcion: p.lograr,
        url: urlPasoPresentaciones(p.numero),
        acceso: "gratis",
      })),
      // Decisión de Pablo, 29 nov 2026: el camino de Presentaciones lleva el botón de color al curso y el bot va con botón secundario.
      paso("bot-presentaciones"),
      paso("curso-presentaciones", { tipo: "Curso", principal: true }),
    ],
  },
  {
    slug: "informacion-y-sintesis",
    titulo: "Información y síntesis",
    trayecto: "De mucha información a una síntesis útil",
    enfoque: "Estudia e investiga con tus propios documentos, convierte reuniones en decisiones, compara fuentes y cierra con prompts listos para el día a día.",
    pasos: [
      paso("guia-notebooklm"),
      paso("guia-deepresearch"),
      paso("reunion-claridad", { tipo: "Laboratorio" }),
      ...PASOS_INFORMACION.map((p): PasoCamino => ({
        slug: p.slug,
        tipo: p.laboratorio ? "Laboratorio" : "Guía",
        titulo: p.titulo,
        descripcion: p.lograr,
        url: urlPasoInformacion(p.numero),
        acceso: "gratis",
      })),
      paso("atajos-ia"),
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
      paso("ebook-pm", { tipo: "Ebook", titulo: "Ebook Product Management sin bullshit", hrefPago: "/recursos/ebook-pm" }),
    ],
  },
  {
    slug: "carrera-profesional",
    titulo: "Carrera profesional",
    trayecto: "De tu CV actual a una búsqueda con plan",
    enfoque: "Define tu objetivo, mejora tu CV y tu LinkedIn, busca vacantes que encajan, escribe a quien contrata y prepara la entrevista. Cierra con un plan de 8 semanas.",
    pasos: [
      // Ocho pasos (Notion, Camino completo. Carrera profesional, 8 pasos corregido, 9 dic 2026). Los Pasos 2 y 4 son las
      // herramientas que ya existían. El Paso 8 es el plan de 8 semanas, dentro de la guía de Gemini Notebook.
      ...[1, 2, 3, 4, 5, 6, 7].map((n): PasoCamino => {
        if (n === 2) return paso("cv-con-ia");
        if (n === 4) return paso("job-prompt-ai");
        const d = PASOS_CARRERA.find((x) => x.numero === n)!;
        return { slug: d.slug, tipo: d.laboratorio ? "Laboratorio" : "Guía", titulo: d.titulo, descripcion: d.lograr, url: urlPasoCarrera(n), acceso: "gratis" };
      }),
      // El plan es de pago y sale de la guía de Gemini Notebook (Reglas sección 3, 21 dic 2026). Mientras no se pueda entregar
      // (en-venta.ts), sigue como paso gratis dentro de la guía, sin precio.
      {
        slug: SLUG_PLAN_CARRERA,
        tipo: "Plan",
        titulo: "Tu plan de carrera de 8 semanas",
        descripcion: `Una meta por semana con lo que te falta en todas tus vacantes guardadas.${entregable(SLUG_PLAN_CARRERA) ? "" : " Está dentro de la guía de Gemini Notebook."}`,
        url: urlPasoCarrera(8),
        acceso: entregable(SLUG_PLAN_CARRERA) ? "de-pago" : "gratis",
        get precio() { return entregable(SLUG_PLAN_CARRERA) ? textoPrecio(SLUG_PLAN_CARRERA) : undefined; },
      },
    ],
  },
  {
    slug: "imagenes-y-videos",
    titulo: "Imágenes y videos",
    trayecto: "De cero a tus primeras imágenes con IA",
    enfoque: "Crea tu primera imagen, arma tu estilo, haz un carrusel y un video con voz, y sigue con comandos listos para imágenes y video.",
    pasos: [
      paso("crear-imagenes-ia", { urlCorta: "/v2/paso/crear-imagenes-ia?desde=camino" }),
      paso("videos-con-ia", { tipo: "Guía" }),
      ...PASOS_IMAGENES.map((p): PasoCamino => ({
        slug: p.slug,
        tipo: p.laboratorio ? "Laboratorio" : "Guía",
        titulo: p.titulo,
        descripcion: p.lograr,
        url: urlPasoImagenes(p.numero),
        acceso: "gratis",
      })),
      paso("atajos-visuales", { tipo: "Guía" }),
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
  const gratis = textoPasosGratis(pasosGratis(c).length);
  const soloEnPremium = c.pasos.filter(esPago).every((p) => p.soloPremium);
  return pago ? `${gratis} y ${pago} ${soloEnPremium ? "en Premium" : "de pago"}` : gratis;
};

// Texto de cuántos pasos hay y cómo se reparten. El cierre que todavía no tiene precio activo no se anuncia.
export const resumenPasos = (c: Camino) => {
  const pago = c.pasos.filter(esPago).length;
  const gratis = pasosGratis(c).length;
  if (!pago) return textoPasosGratis(gratis);
  const soloEnPremium = c.pasos.filter(esPago).every((p) => p.soloPremium);
  return `${gratis + pago} pasos, ${gratis} gratis y ${pago} ${soloEnPremium ? "en Premium" : "de pago"}`;
};
