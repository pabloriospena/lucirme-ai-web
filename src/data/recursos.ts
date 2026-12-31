// Índice de contenido de lucirme.com (Web LuciRMe v2).
//
// Una entrada por recurso. El índice /recursos se arma desde este archivo y no desde la carpeta.
// Las bandas vacías no se muestran.
//
// Reglas de redacción (Reglas LuciRMe en Notion): voz de la web en español neutro, tuteando.
// Solo puntos, comas, signos de admiración e interrogación. Sin comillas, dos puntos, paréntesis ni guiones.
// Sin precios ni fechas. Los precios viven solo en Hotmart y en Reglas sección 3.
//
// Los temas son los seis de src/data/temas.ts (Sesión 3, aprobados por Pablo el 2 dic 2026).

import type { Tema } from "./temas";

export type BandaId = "paso-a-paso" | "guias-herramientas" | "clases" | "prompts" | "biblioteca";
export type Formato = "Camino" | "Guía" | "Herramienta" | "Clase" | "Prompts";

export interface Recurso {
  slug: string;
  url: string;
  titulo: string;
  descripcion: string;
  banda: BandaId;
  formato: Formato;
  // Tema principal, el que se mide. Uno solo por recurso.
  tema: Tema;
  // Temas secundarios, solo etiqueta. No cuentan en la medición.
  temasSecundarios?: Tema[];
  // Enlace discreto, sin tarjeta. Se usa para la Ruta Product, que sigue congelada.
  secundaria?: boolean;
  // Etiquetas de herramienta, dificultad y área.
  herramienta?: string;
  dificultad?: Dificultad;
  area?: string;
  // Estado de acceso que ve la persona. Si falta, se asume gratis.
  acceso?: Acceso;
  // Clave en src/data/precios.ts, solo para recursos de pago.
  precio?: string;
  // Camino al que pertenece una guía que no es un paso de CAMINOS (Claude, Evidencia, Web). Se usa en el filtro de /recursos.
  camino?: string;
}

export type Dificultad = "Para empezar" | "Para avanzar";
export type Acceso = "gratis" | "gratis-correo" | "de-pago" | "o-con-invitaciones";

// Recursos que piden correo antes de abrirse. Salen de leer cada página (formulario con unlock-recurso o unlock-guia).
const PIDEN_CORREO = new Set([
  "guia-notebooklm", "guia-deepresearch", "checklistpm-vol1", "prompteador",
  "shapeup-builder", "crear-imagenes-ia", "backlog-detox", "reunion-claridad", "cv-con-ia", "job-prompt-ai",
  "ideador-producto", "ai-solver", "videos-con-ia",
]);
const HERRAMIENTA: Record<string, string> = {
  "guia-notebooklm": "Gemini Notebook", "ruta-claude": "Claude", "guia-deepresearch": "Gemini y ChatGPT",
};
const AREA: Record<string, string> = {
  "ruta-evidencia": "Product Management", "ruta-product": "Product Management", "checklistpm-vol1": "Product Management",
  "ebook-pm": "Product Management", "ideador-producto": "Product Management", "backlog-detox": "Product Management",
  "shapeup-builder": "Product Management", "ai-solver": "Product Management",
  "atajos-visuales": "Multimedia", "videos-con-ia": "Multimedia", "crear-imagenes-ia": "Multimedia", "presentaciones-con-ia": "Multimedia",
  "curso-presentaciones": "Multimedia", "bot-presentaciones": "Multimedia",
  "cv-con-ia": "Carrera", "job-prompt-ai": "Carrera", "reunion-claridad": "Carrera",
};
const SECUNDARIOS: Record<string, Tema[]> = {
  "guia-notebooklm": ["Carrera y empleo"],
  "reunion-claridad": ["Producto y decisiones con evidencia"],
  "checklistpm-vol1": ["Prompts para el día a día"],
};
const AVANZADO = new Set(["guia-deepresearch", "shapeup-builder", "ai-solver", "ideador-producto", "ruta-evidencia"]);

export const BANDAS: { id: BandaId; nombre: string; descripcion: string }[] = [
  {
    id: "paso-a-paso",
    nombre: "Paso a paso",
    descripcion: "Caminos para avanzar con IA de a un paso, con ejemplos.",
  },
  {
    id: "guias-herramientas",
    nombre: "Guías y herramientas",
    descripcion: "Guías para leer y aplicar, y herramientas para usar ya.",
  },
  {
    id: "clases",
    nombre: "Clases en vivo",
    descripcion: "Clases en vivo con Pablo.",
  },
  {
    id: "biblioteca",
    nombre: "Biblioteca",
    descripcion: "Artículos que responden una pregunta concreta sobre IA aplicada.",
  },
  {
    id: "prompts",
    nombre: "Prompts",
    descripcion: "Prompts listos para copiar, filtrados por tema.",
  },
];

export const RECURSOS: Recurso[] = [
  // Paso a paso
  {
    slug: "ruta-claude",
    url: "/ruta-claude",
    titulo: "Camino Claude",
    descripcion: "Ocho pasos para usar Claude en tu trabajo real, con ejemplos para emprendedores y empleados.",
    banda: "paso-a-paso",
    formato: "Camino",
    tema: "Estudiar e investigar con tus documentos",
  },
  {
    slug: "ruta-evidencia",
    url: "/ruta-evidencia",
    titulo: "Camino Evidencia",
    descripcion: "Cinco pasos para convertir entrevistas en una decisión de producto, con cada afirmación atada a una cita.",
    banda: "paso-a-paso",
    formato: "Camino",
    tema: "Producto y decisiones con evidencia",
  },
  {
    slug: "ruta-product",
    url: "/ruta-product",
    titulo: "Camino Product Management con IA",
    descripcion: "Camino para Product Managers.",
    banda: "paso-a-paso",
    formato: "Camino",
    tema: "Producto y decisiones con evidencia",
    secundaria: true,
  },

  // Guías
  {
    slug: "guia-notebooklm",
    url: "/recursos/guia-notebooklm",
    titulo: "Guía de Gemini Notebook",
    descripcion: "Todo en una guía. Prepara tus fuentes, copia prompts para resumir, evaluarte y estudiar, y arma tu plan de carrera.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Estudiar e investigar con tus documentos",
  },
  {
    slug: "guia-deepresearch",
    url: "/recursos/guia-deepresearch",
    titulo: "Guía de Deep Research",
    descripcion: "Cómo investigar un tema a fondo con Gemini y ChatGPT.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Estudiar e investigar con tus documentos",
  },
  {
    slug: "checklistpm-vol1",
    url: "/recursos/checklistpm-vol1",
    titulo: "Guía de prompting para PMs",
    descripcion: "Una fórmula para pedir mejor y cuatro prompts para historias de usuario, roadmap y priorización.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Producto y decisiones con evidencia",
  },
  {
    slug: "ebook-pm",
    url: "/recursos/ebook-pm",
    titulo: "Ebook de Product Management",
    descripcion: "Un manual de Product Management directo, para aplicar IA con criterio.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Producto y decisiones con evidencia",
    acceso: "de-pago",
    precio: "ebook-pm",
  },
  {
    slug: "atajos-ia",
    url: "/recursos/atajos-ia",
    titulo: "Atajos de IA",
    descripcion: "Dieciocho prompts prácticos para copiar, pegar y adaptar.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Prompts para el día a día",
    acceso: "de-pago",
    precio: "atajos-ia",
  },
  {
    slug: "atajos-visuales",
    url: "/recursos/atajos-visuales",
    titulo: "Atajos visuales",
    descripcion: "Comandos para crear imágenes y video con IA, organizados por casos reales.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Imágenes y contenido visual",
    acceso: "de-pago",
    precio: "atajos-visuales",
  },
  {
    slug: "presentaciones-con-ia",
    url: "/recursos/presentaciones-con-ia",
    titulo: "Presentaciones con IA en 30 minutos",
    descripcion: "Un método corto y prompts de copia rápida para armar tu presentación.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Presentar y comunicar",
  },
  {
    slug: "imagenes-paso-3",
    url: "/camino/imagenes-y-videos/paso-3",
    titulo: "Fotos de producto que venden",
    descripcion: "Tres fotos de tu producto en escenas distintas, a partir de una foto del celular.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Imágenes y contenido visual",
    secundaria: true,
  },
  {
    slug: "imagenes-paso-4",
    url: "/camino/imagenes-y-videos/paso-4",
    titulo: "Tu estilo siempre igual",
    descripcion: "Una ficha de estilo para que todas tus imágenes se vean de la misma marca.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Imágenes y contenido visual",
    secundaria: true,
  },
  {
    slug: "imagenes-paso-5",
    url: "/camino/imagenes-y-videos/paso-5",
    titulo: "Un carrusel para redes en Canva",
    descripcion: "Un carrusel de 5 imágenes con un mensaje que se puede guardar.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Imágenes y contenido visual",
    secundaria: true,
  },
  {
    slug: "imagenes-paso-6",
    url: "/camino/imagenes-y-videos/paso-6",
    titulo: "Laboratorio Guion y prompts para tu video",
    descripcion: "El guion de 30 segundos en 4 bloques con el prompt de cada bloque.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Imágenes y contenido visual",
    secundaria: true,
  },
  {
    slug: "imagenes-paso-7",
    url: "/camino/imagenes-y-videos/paso-7",
    titulo: "Tu primer video con voz",
    descripcion: "Un video vertical de 20 a 30 segundos con voz, imágenes y texto en pantalla.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Imágenes y contenido visual",
    secundaria: true,
  },
  {
    slug: "imagenes-paso-8",
    url: "/camino/imagenes-y-videos/paso-8",
    titulo: "Tu mes de contenido visual",
    descripcion: "Un calendario de 4 semanas con 3 piezas por semana.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Imágenes y contenido visual",
    secundaria: true,
  },
  {
    slug: "informacion-paso-4",
    url: "/camino/informacion-y-sintesis/paso-4",
    titulo: "Laboratorio Síntesis de fuentes",
    descripcion: "Una síntesis de máximo 250 palabras con la fuente de cada punto.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Estudiar e investigar con tus documentos",
    secundaria: true,
  },
  {
    slug: "informacion-paso-5",
    url: "/camino/informacion-y-sintesis/paso-5",
    titulo: "Compara fuentes y encuentra contradicciones",
    descripcion: "Saber en diez minutos si una fuente merece tu confianza.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Estudiar e investigar con tus documentos",
    secundaria: true,
  },
  {
    slug: "informacion-paso-6",
    url: "/camino/informacion-y-sintesis/paso-6",
    titulo: "Tu radar semanal de información",
    descripcion: "Un cuaderno con tus fuentes de la semana y una síntesis que puedes compartir.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Estudiar e investigar con tus documentos",
    secundaria: true,
  },
  {
    slug: "carrera-paso-1",
    url: "/camino/carrera-profesional/paso-1",
    titulo: "Tu objetivo en una frase",
    descripcion: "Una frase con el cargo, el tipo de empresa y la ciudad o modalidad que buscas.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Carrera y empleo",
    secundaria: true,
  },
  {
    slug: "carrera-paso-3",
    url: "/camino/carrera-profesional/paso-3",
    titulo: "Tu perfil de LinkedIn",
    descripcion: "Un titular y una sección Acerca de que dicen lo mismo que tu objetivo.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Carrera y empleo",
    secundaria: true,
  },
  {
    slug: "carrera-paso-5",
    url: "/camino/carrera-profesional/paso-5",
    titulo: "Laboratorio Encaje con la vacante",
    descripcion: "Tu encaje de 1 a 5 con cada vacante y lo que te falta.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Carrera y empleo",
    secundaria: true,
  },
  {
    slug: "carrera-paso-6",
    url: "/camino/carrera-profesional/paso-6",
    titulo: "El mensaje y tu red",
    descripcion: "Un mensaje enviado a quien contrata o a alguien de la empresa.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Carrera y empleo",
    secundaria: true,
  },
  {
    slug: "carrera-paso-7",
    url: "/camino/carrera-profesional/paso-7",
    titulo: "Prepara la entrevista",
    descripcion: "Tres historias listas y un ensayo con la IA haciendo de entrevistador.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Carrera y empleo",
    secundaria: true,
  },
  {
    slug: "presentaciones-paso-2",
    url: "/camino/presentaciones/paso-2",
    titulo: "Tu mensaje en una frase",
    descripcion: "Una frase de máximo 20 palabras que tu público debería recordar.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Presentar y comunicar",
    secundaria: true,
  },
  {
    slug: "presentaciones-paso-3",
    url: "/camino/presentaciones/paso-3",
    titulo: "La estructura y el laboratorio",
    descripcion: "Una presentación de 6 a 8 diapositivas con un título que afirma algo en cada una.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Presentar y comunicar",
    secundaria: true,
  },
  {
    slug: "presentaciones-paso-4",
    url: "/camino/presentaciones/paso-4",
    titulo: "De texto a diapositivas con diseño",
    descripcion: "Tu presentación con diseño en Canva o Google Slides, sin diseñar desde cero.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Presentar y comunicar",
    secundaria: true,
  },
  {
    slug: "presentaciones-paso-5",
    url: "/camino/presentaciones/paso-5",
    titulo: "Datos y gráficos sin errores",
    descripcion: "Un gráfico claro por cada dato importante, verificado contra tu fuente.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Presentar y comunicar",
    secundaria: true,
  },
  {
    slug: "presentaciones-paso-6",
    url: "/camino/presentaciones/paso-6",
    titulo: "Ensaya y prepárate para las preguntas",
    descripcion: "Notas para hablar y respuestas a las tres preguntas más difíciles.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Presentar y comunicar",
    secundaria: true,
  },
  {
    slug: "presentaciones-paso-7",
    url: "/camino/presentaciones/paso-7",
    titulo: "Revisión final de 10 minutos",
    descripcion: "Una presentación que no se nota hecha a la carrera.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Presentar y comunicar",
    secundaria: true,
  },

  {
    slug: "curso-presentaciones",
    url: "/recursos/curso-presentaciones",
    titulo: "Curso de presentaciones con IA",
    descripcion: "Un método de 5 pasos para convertir información dispersa en una presentación ejecutiva verificable.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Presentar y comunicar",
    acceso: "de-pago",
    precio: "curso-presentaciones",
  },

  {
    slug: "proyectos-listos",
    url: "/recursos/proyectos-listos",
    titulo: "Proyectos listos para tu trabajo",
    descripcion: "Cinco proyectos de IA ya armados para tareas que repites en tu trabajo.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Prompts para el día a día",
    acceso: "de-pago",
    precio: "proyectos-listos",
  },
  {
    slug: "cifras-con-ia",
    url: "/recursos/cifras-con-ia",
    titulo: "Tus cifras con IA, comprobadas",
    descripcion: "Analiza las cifras de tu negocio con IA y comprueba de dónde sale cada total.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Producto y decisiones con evidencia",
    acceso: "de-pago",
    precio: "cifras-con-ia",
  },

  // Herramientas
  {
    slug: "prompteador",
    url: "/recursos/prompteador",
    titulo: "Prompteador",
    descripcion: "Mejora tus prompts con una fórmula simple para obtener mejores respuestas.",
    banda: "guias-herramientas",
    formato: "Herramienta",
    tema: "Prompts para el día a día",
  },
  {
    slug: "bot-presentaciones",
    url: "/recursos/bot-presentaciones",
    titulo: "Bot de presentaciones",
    descripcion: "Ordena tus ideas dispersas en un discurso claro y estructurado, sin perder tu voz.",
    banda: "guias-herramientas",
    formato: "Herramienta",
    tema: "Presentar y comunicar",
    acceso: "de-pago",
    precio: "bot-presentaciones",
  },
  {
    slug: "crear-imagenes-ia",
    url: "/recursos/crear-imagenes-ia",
    titulo: "Crea tu primera imagen con IA",
    descripcion: "Abre una herramienta, adjunta una foto y prueba comandos sin saber de prompts. Termina en Atajos visuales.",
    banda: "guias-herramientas",
    formato: "Herramienta",
    tema: "Imágenes y contenido visual",
  },
  // Guías gratis de los caminos, sin correo (Notion, Contenido completo de la web por camino, 9 dic 2026; publicar 11 dic 2026).
  {
    slug: "primer-conector",
    url: "/recursos/primer-conector",
    titulo: "Qué conector conectar primero",
    descripcion: "Elige tu primer conector según dónde vive tu trabajo, sin conectar todo de una vez.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Estudiar e investigar con tus documentos",
    herramienta: "Claude",
    camino: "claude",
  },
  {
    slug: "grabar-entrevistas",
    url: "/recursos/grabar-entrevistas",
    titulo: "Cómo grabar y transcribir entrevistas sin perder citas",
    descripcion: "Lo mínimo para que tus conversaciones terminen en un texto del que puedas sacar citas exactas.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Producto y decisiones con evidencia",
    area: "Product Management",
    camino: "evidencia",
  },
  {
    slug: "voz-con-ia",
    url: "/recursos/voz-con-ia",
    titulo: "Voz con IA para tus videos",
    descripcion: "Cómo darle voz a un video sin grabarte, sin que suene a robot.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Imágenes y contenido visual",
    area: "Multimedia",
    camino: "imagenes-y-videos",
  },
  {
    slug: "videos-con-ia",
    url: "/recursos/videos-con-ia",
    titulo: "Videos con IA desde una foto",
    descripcion: "Convierte una foto de tu producto en un video corto y vertical, con prompts para copiar.",
    banda: "guias-herramientas",
    formato: "Guía",
    tema: "Imágenes y contenido visual",
  },
  {
    slug: "reunion-claridad",
    url: "/recursos/reunion-claridad",
    titulo: "De la reunión a decisiones claras",
    descripcion: "Convierte una conversación larga en decisiones, responsables y próximos pasos con Gemini Notebook.",
    banda: "guias-herramientas",
    formato: "Herramienta",
    tema: "Estudiar e investigar con tus documentos",
  },
  {
    slug: "cv-con-ia",
    url: "/recursos/cv-con-ia",
    titulo: "Tu CV con IA",
    descripcion: "Pega tu texto actual y obtén un CV pensado para los filtros de selección.",
    banda: "guias-herramientas",
    formato: "Herramienta",
    tema: "Carrera y empleo",
  },
  {
    slug: "job-prompt-ai",
    url: "/recursos/job-prompt-ai",
    titulo: "Prompt para buscar vacantes",
    descripcion: "Genera prompts de búsqueda avanzada para encontrar vacantes y pégalos en Perplexity.",
    banda: "guias-herramientas",
    formato: "Herramienta",
    tema: "Carrera y empleo",
  },
  {
    slug: "ideador-producto",
    url: "/recursos/ideador-producto",
    titulo: "Ideador de productos",
    descripcion: "Mapea, valida y pule tu idea de producto en cuatro fases.",
    banda: "guias-herramientas",
    formato: "Herramienta",
    tema: "Producto y decisiones con evidencia",
  },
  {
    slug: "backlog-detox",
    url: "/recursos/backlog-detox",
    titulo: "Backlog Detox",
    descripcion: "Pega tu backlog y clasifica qué hacer ya, qué validar primero y qué archivar.",
    banda: "guias-herramientas",
    formato: "Herramienta",
    tema: "Producto y decisiones con evidencia",
  },
  {
    slug: "shapeup-builder",
    url: "/recursos/shapeup-builder",
    titulo: "Constructor de pitches ShapeUp",
    descripcion: "Crea un pitch de producto con ShapeUp y reduce riesgos antes de desarrollar.",
    banda: "guias-herramientas",
    formato: "Herramienta",
    tema: "Producto y decisiones con evidencia",
  },
  {
    slug: "ai-solver",
    url: "/recursos/ai-solver",
    titulo: "IA Solver",
    descripcion: "Resuelve problemas de producto con una lógica de priorización clara.",
    banda: "guias-herramientas",
    formato: "Herramienta",
    tema: "Producto y decisiones con evidencia",
  },
];

// Fuera del índice por ahora, pendientes de decisión de Pablo:
// - curso-presentaciones: curso de pago grabado, ¿primera grabación de Clases en vivo o página suelta?
// - career-path-notebooklm: hoy pide login, ¿queda abierta con correo?
// Archivadas, sin enlace: procesador-siigo y roadmap-builder.

export const recursosDeBanda = (banda: BandaId) => RECURSOS.filter((r) => r.banda === banda);

export const temasEnUso = () => {
  const temas = new Set<string>();
  for (const r of RECURSOS) {
    if (!r.secundaria) temas.add(r.tema);
  }
  return [...temas].sort((a, b) => a.localeCompare(b, "es"));
};

// Completa etiquetas y acceso sin repetirlos en cada entrada.
for (const r of RECURSOS) {
  r.herramienta ??= HERRAMIENTA[r.slug];
  r.area ??= AREA[r.slug] ?? "Todas";
  if (SECUNDARIOS[r.slug]) r.temasSecundarios ??= SECUNDARIOS[r.slug];
  r.dificultad ??= AVANZADO.has(r.slug) ? "Para avanzar" : "Para empezar";
  r.acceso ??= PIDEN_CORREO.has(r.slug) ? "gratis-correo" : "gratis";
}

export const valoresFiltro = (campo: "tema" | "herramienta" | "dificultad" | "area") => {
  const set = new Set<string>();
  for (const r of RECURSOS) {
    if (r.secundaria) continue;
    const v = r[campo];
    if (v) set.add(v);
  }
  return [...set].sort((a, b) => a.localeCompare(b, "es"));
};

export const conteoBanda = (banda: BandaId) => recursosDeBanda(banda).filter((r) => !r.secundaria).length;

// Guías que no son paso de ningún camino y no tienen ficha en RECURSOS. Las usan /recursos y Lucki.
export const GUIAS_SUELTAS = [
  { url: "/recursos/leer-pdfs", titulo: "Lee los PDF de una carpeta con IA" },
  { url: "/recursos/leer-planos", titulo: "Lee planos de construcción con IA" },
  { url: "/recursos/capacitar-talentos", titulo: "Capacita a tus nuevos talentos con Gemini Notebook" },
];
