// Laboratorios interactivos por camino (Notion, Laboratorios interactivos por camino v2 y Configuración de los 6
// laboratorios, 9 dic 2026). Aquí va lo que ve la persona. El camino Web suma dos
// (Notion, Configuración de los 6 laboratorios, secciones 7 y 8, 23 dic 2026). Las instrucciones de la IA viven en la base
// (laboratorio_instrucciones) porque este repo es público. Textos en tú y con los signos de Reglas sección 1.

export type SlugLab =
  | "presentaciones"
  | "mi-contexto"
  | "encaje-vacante"
  | "hallazgos-con-cita"
  | "sintesis-de-fuentes"
  | "video-30-segundos"
  | "textos-pagina"
  | "revisa-pagina";

export type Entrada =
  | { clave: string; tipo: "texto" | "parrafo"; etiqueta: string; max: number; ayuda?: string; opcional?: boolean }
  | { clave: string; tipo: "opcion" | "varias"; etiqueta: string; opciones: string[]; opcional?: boolean }
  | { clave: string; tipo: "fuentes"; etiqueta: string; max: number; gratis: number; avanzada: number };

export type TipoResultado = "bloques" | "diapositivas" | "hallazgos" | "vacante" | "video";

export interface Laboratorio {
  slug: SlugLab;
  nombre: string;
  camino: string;
  caminoTitulo: string;
  promesa: string;
  tipo: TipoResultado;
  entradas: Entrada[];
  gratis: string;
  /** Todo el laboratorio es de Premium. No tiene parte gratis ni se vende suelto. */
  soloPremium?: boolean;
  /** Parte que se abre con el producto del camino o con Premium. Sin ella todo es gratis. */
  avanzada?: {
    /** Producto del camino que también la abre, comprado o con puntos. Sin él solo la abre Premium. */
    producto?: string; productoTitulo?: string; url?: string; texto: string; accion?: string; minimo?: number;
  };
  /** Dónde se usa dentro del camino, para volver a la guía de uso. */
  guia: { titulo: string; url: string };
  descargas: ("md" | "docx" | "pptx" | "csv" | "pdf")[];
}

export const USOS_POR_DIA = 3;
export const PUNTOS_PRIMER_USO = 50;

/** Laboratorios encendidos en producción. Cada uno entra solo con el sí de Pablo. En vista previa se ven todos. */
export const LABS_PUBLICADOS: SlugLab[] = [
  "presentaciones", "mi-contexto", "encaje-vacante", "hallazgos-con-cita", "sintesis-de-fuentes", "video-30-segundos",
  "textos-pagina", "revisa-pagina",
];

export const labVisible = (slug: SlugLab) =>
  (typeof process !== "undefined" && process.env.VERCEL_ENV === "preview") || LABS_PUBLICADOS.includes(slug);

export const HERRAMIENTAS = ["Gmail", "Google Calendar", "Google Drive", "Notion", "Canva", "Slack", "Excel", "Otra"];
export const ESTRUCTURAS = ["Pedir algo", "Mostrar avance", "Vender una idea", "Enseñar", "Dar malas noticias", "Presentar resultados"];

export const LABORATORIOS: Laboratorio[] = [
  {
    slug: "presentaciones",
    nombre: "Estructura de tu presentación",
    camino: "presentaciones",
    caminoTitulo: "Presentaciones",
    promesa: "Pega tus notas y sale el mensaje central y una presentación de 6 a 8 diapositivas, lista para descargar.",
    tipo: "diapositivas",
    entradas: [
      { clave: "publico", tipo: "texto", etiqueta: "A quién le presentas", max: 200 },
      { clave: "objetivo", tipo: "texto", etiqueta: "Qué quieres que pase después", max: 300 },
      { clave: "estructura", tipo: "opcion", etiqueta: "Elige la estructura", opciones: ESTRUCTURAS },
      { clave: "notas", tipo: "parrafo", etiqueta: "Pega tus notas", max: 8000, ayuda: "Sin datos personales ni información confidencial." },
    ],
    gratis: "Estructura, preguntas difíciles y descarga para PowerPoint, Google Slides o Canva.",
    avanzada: { texto: "Las notas de lo que dices en cada diapositiva, respuestas cortas a las preguntas difíciles y un resumen de una página para enviar." },
    guia: { titulo: "La estructura y el laboratorio", url: "/camino/presentaciones/paso-3" },
    descargas: ["pptx", "md"],
  },
  {
    slug: "mi-contexto",
    nombre: "Mi contexto para Claude",
    camino: "claude",
    caminoTitulo: "Claude",
    promesa: "Ocho preguntas sobre tu trabajo y sale tu página de contexto, las instrucciones de tu proyecto y tu primer prompt.",
    tipo: "bloques",
    entradas: [
      { clave: "trabajo", tipo: "parrafo", etiqueta: "Qué haces en tu trabajo, en dos líneas", max: 500 },
      { clave: "para", tipo: "texto", etiqueta: "Para quién trabajas. Clientes, jefe o equipo", max: 200 },
      { clave: "temporada", tipo: "parrafo", etiqueta: "En qué estás esta temporada. Hasta tres cosas", max: 500 },
      { clave: "respuestas", tipo: "texto", etiqueta: "Cómo te gusta que te respondan", max: 200, ayuda: "Corto o largo, formal o cercano." },
      { clave: "nunca", tipo: "texto", etiqueta: "Qué nunca debe hacer la IA", max: 300 },
      { clave: "herramientas", tipo: "varias", etiqueta: "Qué herramientas usas cada día", opciones: HERRAMIENTAS },
      { clave: "fechas", tipo: "texto", etiqueta: "Fechas importantes de este mes", max: 300, opcional: true },
      { clave: "tarea", tipo: "texto", etiqueta: "Una tarea que repites cada semana", max: 300 },
    ],
    gratis: "Tu contexto, las instrucciones del proyecto y el primer prompt.",
    avanzada: {
      producto: "ruta-claude-tramo-pago",
      productoTitulo: "Pasos 5 a 7 de la Ruta Claude",
      url: "/ruta-claude/kit",
      texto: "Qué conectar primero, el prompt para leerlo y el texto de tu tarea programada semanal.",
    },
    guia: { titulo: "Camino Claude", url: "/ruta-claude" },
    descargas: ["md", "docx"],
  },
  {
    slug: "encaje-vacante",
    nombre: "Encaje con la vacante",
    camino: "carrera-profesional",
    caminoTitulo: "Carrera profesional",
    promesa: "Pega tu CV y el aviso y sale qué tan bien encajas, qué te falta, el mensaje para quien contrata y cinco preguntas para ensayar.",
    tipo: "vacante",
    entradas: [
      { clave: "cargo", tipo: "texto", etiqueta: "Cargo", max: 120 },
      { clave: "empresa", tipo: "texto", etiqueta: "Empresa", max: 120 },
      { clave: "cv", tipo: "parrafo", etiqueta: "Pega tu CV en texto", max: 8000, ayuda: "Quita tu documento, dirección y teléfono antes de pegarlo." },
      { clave: "aviso", tipo: "parrafo", etiqueta: "Pega el aviso de la vacante", max: 8000 },
    ],
    gratis: "Ficha de cada vacante en tu hoja de búsqueda y descarga para Google Sheets o Excel.",
    avanzada: {
      producto: "plan-carrera-8-semanas",
      productoTitulo: "Tu plan de carrera de 8 semanas",
      url: "/camino/carrera-profesional",
      texto: "Un plan de 8 semanas armado con lo que más te falta en tus vacantes.",
      accion: "Armar mi plan de 8 semanas",
      minimo: 3,
    },
    guia: { titulo: "Laboratorio Encaje con la vacante", url: "/camino/carrera-profesional/paso-5" },
    descargas: ["csv"],
  },
  {
    slug: "hallazgos-con-cita",
    nombre: "Hallazgos con cita",
    camino: "evidencia",
    caminoTitulo: "Evidencia",
    promesa: "Pega una entrevista y salen los hallazgos, cada uno con su cita. La herramienta comprueba que cada cita esté tal cual en tu texto.",
    tipo: "hallazgos",
    entradas: [
      { clave: "tema", tipo: "texto", etiqueta: "Sobre qué tema fue la entrevista", max: 200 },
      { clave: "codigo", tipo: "texto", etiqueta: "Código de la entrevista", max: 12, ayuda: "E1, E2, E3 y así." },
      { clave: "transcripcion", tipo: "parrafo", etiqueta: "Pega la transcripción sin nombres ni datos personales", max: 15000 },
    ],
    gratis: "Una entrevista a la vez, con la comprobación de citas y descarga para Notion o Sheets.",
    avanzada: {
      producto: "kit-evidencia",
      productoTitulo: "Kit de Evidencia",
      url: "/ruta-evidencia/kit",
      texto: "Varias entrevistas en el mismo tablero, lo que se repite y la frase para decidir.",
      accion: "Ver lo que se repite",
      minimo: 2,
    },
    guia: { titulo: "Camino Evidencia", url: "/ruta-evidencia" },
    descargas: ["csv"],
  },
  {
    slug: "sintesis-de-fuentes",
    nombre: "Síntesis de fuentes",
    camino: "informacion-y-sintesis",
    caminoTitulo: "Información y síntesis",
    promesa: "Pega de 2 a 5 textos sobre un tema y sale una página con lo nuevo, lo que no está claro y lo que toca hacer, con la fuente de cada punto.",
    tipo: "bloques",
    entradas: [
      { clave: "tema", tipo: "texto", etiqueta: "Tema en una línea", max: 200 },
      { clave: "lector", tipo: "opcion", etiqueta: "Para quién es la síntesis", opciones: ["Para mí", "Para mi equipo", "Para mi jefe"] },
      { clave: "fuentes", tipo: "fuentes", etiqueta: "Fuentes", max: 6000, gratis: 2, avanzada: 5 },
    ],
    gratis: "Hasta 2 fuentes, con una ficha por fuente y descarga en Word.",
    avanzada: {
      producto: "guia-notebooklm",
      productoTitulo: "Guía de Gemini Notebook completa",
      url: "/recursos/guia-notebooklm",
      texto: "Hasta 5 fuentes, lo que se contradice y preguntas de repaso.",
    },
    guia: { titulo: "Laboratorio Síntesis de fuentes", url: "/camino/informacion-y-sintesis/paso-4" },
    descargas: ["md", "docx"],
  },
  {
    slug: "video-30-segundos",
    nombre: "Guion y prompts para tu video",
    camino: "imagenes-y-videos",
    caminoTitulo: "Imágenes y videos",
    promesa: "Cuenta qué vendes y sale el guion de 30 segundos en cuatro bloques, con el texto en pantalla y un prompt de imagen para cada uno.",
    tipo: "video",
    entradas: [
      { clave: "que", tipo: "parrafo", etiqueta: "Qué vendes o qué quieres contar", max: 600 },
      { clave: "para", tipo: "texto", etiqueta: "Para quién", max: 200 },
      { clave: "accion", tipo: "texto", etiqueta: "Qué debe hacer quien lo vea al final", max: 200 },
      { clave: "estilo", tipo: "opcion", etiqueta: "Estilo", opciones: ["Real con tu producto", "Ilustrado", "Animado"] },
    ],
    gratis: "Guion, texto en pantalla y prompts de imagen.",
    avanzada: {
      producto: "atajos-visuales",
      productoTitulo: "Atajos visuales",
      url: "/recursos/atajos-visuales",
      texto: "Un prompt de video con movimiento de cámara para cada bloque y el comando que mejor encaja.",
    },
    guia: { titulo: "Laboratorio Guion y prompts para tu video", url: "/camino/imagenes-y-videos/paso-6" },
    descargas: ["md", "pdf"],
  },
  {
    slug: "textos-pagina",
    nombre: "Textos de tu página",
    camino: "web",
    caminoTitulo: "Web",
    promesa: "Pega tus cinco líneas y salen todos los textos de tu página, del título al botón.",
    tipo: "bloques",
    entradas: [
      { clave: "lineas", tipo: "parrafo", etiqueta: "Pega tus cinco líneas del paso 1", max: 1500, ayuda: "Sin datos personales ni información confidencial." },
      { clave: "accion", tipo: "texto", etiqueta: "Qué debe hacer quien visita tu página", max: 200 },
    ],
    gratis: "Todos los textos y descarga en un archivo .md.",
    guia: { titulo: "Laboratorio Textos de tu página", url: "/ruta-web/paso-2" },
    descargas: ["md"],
  },
  {
    slug: "revisa-pagina",
    nombre: "Revisa tu página publicada",
    camino: "web",
    caminoTitulo: "Web",
    promesa: "Pega el texto de tu página y sale qué entiende quien llega, los tres cambios que más ayudan y un prompt para aplicarlos.",
    tipo: "bloques",
    entradas: [
      { clave: "texto", tipo: "parrafo", etiqueta: "Pega todo el texto que se ve en tu página publicada", max: 8000, ayuda: "Sin datos personales ni información confidencial." },
      { clave: "para", tipo: "texto", etiqueta: "Para quién es y qué debe hacer quien la visita", max: 300 },
      { clave: "celular", tipo: "parrafo", etiqueta: "Qué viste raro al abrirla en el celular", max: 500, opcional: true },
    ],
    gratis: "La revisión, los textos nuevos y el prompt, con descarga en un archivo .md.",
    soloPremium: true,
    guia: { titulo: "Laboratorio Revisa tu página publicada", url: "/ruta-web/paso-6" },
    descargas: ["md"],
  },
];

/** Lo que promete la parte avanzada. El comando de Atajos visuales solo se ofrece cuando su lista ya está cargada. */
export const textoAvanzadoDe = (lab: Laboratorio, hayComandos: boolean) =>
  lab.slug === "video-30-segundos" && !hayComandos ? "Un prompt de video con movimiento de cámara para cada bloque." : lab.avanzada?.texto;

export const labDe = (slug: string | undefined) => LABORATORIOS.find((l) => l.slug === slug);
/** El paso de un camino nombra su laboratorio por el nombre que ve la persona. */
export const labPorNombre = (nombre: string | undefined) => LABORATORIOS.find((l) => l.nombre === nombre);
