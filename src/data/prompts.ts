// Banda Prompts de lucirme.com (Web LuciRMe v2). Cada prompt tiene título, para qué sirve y el texto que se copia.
// Escritos por Web v2 para esta banda. Pablo los revisa antes de salir a producción.
// Reglas de redacción de la web: español neutro, tuteando, solo puntos, comas y signos de admiración e interrogación.
// Cada prompt termina pidiendo el material, que la persona pega justo después de copiarlo.
// Los temas son los seis de src/data/temas.ts (Sesión 3), los mismos de la lista de espera de /clases.

import { TEMAS, type Tema } from "./temas.ts";

export const TEMAS_PROMPTS = TEMAS;

export type TemaPrompt = Tema;

// Caminos de la banda, en el orden en que se muestran (aprobado por Pablo el 8 dic 2026).
// nombre va en el encabezado, corto en el filtro y enlace en el siguiente paso de cada tarjeta.
export const CAMINOS_PROMPTS = [
  { slug: "presentaciones", nombre: "Presentaciones", corto: "Presentaciones", url: "/camino/presentaciones", enlace: "Ver el camino de Presentaciones" },
  { slug: "claude", nombre: "Claude", corto: "Claude", url: "/ruta-claude", enlace: "Ver el camino de Claude" },
  { slug: "informacion-y-sintesis", nombre: "Información y síntesis", corto: "Síntesis", url: "/camino/informacion-y-sintesis", enlace: "Ver el camino de Información y síntesis" },
  { slug: "imagenes-y-videos", nombre: "Imágenes y videos", corto: "Imágenes", url: "/camino/imagenes-y-videos", enlace: "Ver el camino de Imágenes y videos" },
  { slug: "carrera-profesional", nombre: "Carrera profesional", corto: "Carrera", url: "/camino/carrera-profesional", enlace: "Ver el camino de Carrera profesional" },
  { slug: "evidencia", nombre: "Evidencia", corto: "Evidencia", url: "/ruta-evidencia", enlace: "Ver el camino de Evidencia" },
  { slug: "product-management", nombre: "Product Management", corto: "Product", url: "/ruta-product", enlace: "Ver el camino de Product Management" },
] as const;

export type CaminoPrompt = (typeof CAMINOS_PROMPTS)[number]["slug"];

const SIN_DATOS = "Antes de pegar, quita nombres, teléfonos, correos y otros datos personales.";

export interface PromptItem {
  camino: CaminoPrompt;
  cuando: string;
  pegar: string;
  recibes: string;
  // Herramienta recomendada (8 dic 2026). Sin probar, Pablo la confirma al probar cada prompt.
  herramienta: string;
  // Aviso para los prompts que reciben datos de personas.
  aviso?: string;
  slug: string;
  titulo: string;
  descripcion: string;
  tema: TemaPrompt;
  texto: string;
}

export const PROMPTS: PromptItem[] = [
  {
    slug: "ordena-mis-ideas-en-un-discurso",
    camino: "presentaciones",
    cuando: "Tienes ideas sueltas y debes hablar de ellas",
    pegar: "Tus ideas como las tengas",
    recibes: "Un discurso con inicio, desarrollo y cierre, y la idea más débil",
    herramienta: "Claude",
    titulo: "Ordena mis ideas en un discurso",
    descripcion: "Convierte ideas sueltas en un discurso con inicio, desarrollo y cierre.",
    tema: "Presentar y comunicar",
    texto:
      "Actúa como un coach de comunicación. Te voy a pasar mis ideas sueltas sobre un tema que voy a presentar. Quiero que las ordenes en un discurso con inicio, desarrollo y cierre, en un tono claro y cercano. Mantén mis palabras y mi voz, y no inventes datos. Al final, dime qué idea quedó más débil y cómo reforzarla. Mis ideas son las siguientes.",
  },
  {
    slug: "esquema-de-presentacion-de-cinco-diapositivas",
    camino: "presentaciones",
    cuando: "Vas a presentar y no sabes por dónde empezar",
    pegar: "El tema y la audiencia",
    recibes: "Cinco diapositivas con título, apoyos e idea visual",
    herramienta: "Claude",
    titulo: "Esquema de una presentación de cinco diapositivas",
    descripcion: "Arma el esquema de una presentación para una audiencia concreta.",
    tema: "Presentar y comunicar",
    texto:
      "Quiero presentar un tema a una audiencia específica. Antes de empezar, hazme las preguntas que necesites sobre la audiencia y el objetivo, una a la vez. Después propón el esquema de una presentación de cinco diapositivas. Para cada diapositiva dame un título que diga la idea principal, tres puntos de apoyo y una sugerencia visual.",
  },
  {
    slug: "reescribe-un-correo-dificil",
    camino: "claude",
    cuando: "Un correo te cuesta y lo sigues aplazando",
    pegar: "Tu borrador",
    recibes: "Una versión breve, otra cálida y la explicación de los cambios",
    herramienta: "Claude",
    titulo: "Reescribe un correo difícil",
    descripcion: "Haz más claro y amable un correo que te cuesta escribir.",
    tema: "Presentar y comunicar",
    texto:
      "Voy a pegarte un correo que me cuesta escribir. Reescríbelo para que sea claro, respetuoso y directo. Dame dos versiones, una breve y una más cálida. Señala qué cambiaste y por qué. No agregues compromisos que yo no haya mencionado. El correo es el siguiente.",
  },
  {
    slug: "explicame-un-tema-desde-cero",
    camino: "informacion-y-sintesis",
    cuando: "Debes entender algo nuevo",
    pegar: "El tema",
    recibes: "Tres niveles de explicación y cinco preguntas para comprobarlo",
    herramienta: "ChatGPT o Claude",
    titulo: "Explícame un tema desde cero",
    descripcion: "Aprende un tema nuevo con una analogía, una explicación y preguntas de práctica.",
    tema: "Estudiar e investigar con tus documentos",
    texto:
      "Quiero entender un tema desde cero. Explícamelo en tres niveles, primero con una analogía de la vida diaria, luego con una explicación sencilla y al final con el detalle técnico. Después hazme cinco preguntas para comprobar si lo entendí y corrige mis respuestas. El tema es el siguiente.",
  },
  {
    slug: "sintetiza-un-documento-largo",
    camino: "informacion-y-sintesis",
    cuando: "No alcanzas a leer todo",
    pegar: "El documento",
    recibes: "Cinco ideas, datos clave, vacíos y dónde verificarlos",
    herramienta: "Gemini Notebook",
    titulo: "Sintetiza un documento largo",
    descripcion: "Saca lo esencial de un documento denso, con cada idea ubicada en el texto.",
    tema: "Estudiar e investigar con tus documentos",
    texto:
      "Te voy a compartir un documento largo. Haz una síntesis con las cinco ideas principales, los datos clave y las preguntas que el documento deja sin responder. Indica en qué parte del documento está cada idea para que pueda verificarla. Si algo no está en el texto, dilo y no lo supongas. El documento es el siguiente.",
  },
  {
    slug: "plan-de-estudio-de-dos-semanas",
    camino: "informacion-y-sintesis",
    cuando: "Quieres aprender algo con 30 minutos al día",
    pegar: "El tema, tu nivel y para qué lo quieres",
    recibes: "Un plan por días con práctica y comprobación",
    herramienta: "ChatGPT o Claude",
    titulo: "Plan de estudio de dos semanas",
    descripcion: "Organiza lo que quieres aprender en bloques cortos de cada día.",
    tema: "Estudiar e investigar con tus documentos",
    texto:
      "Quiero aprender un tema en dos semanas, con 30 minutos al día. Empieza preguntándome mi nivel actual y para qué quiero aprenderlo. Con mis respuestas, diseña un plan por días con un objetivo pequeño, una actividad práctica y una forma de comprobar que avancé. El tema es el siguiente.",
  },
  {
    slug: "describe-la-imagen-que-necesitas",
    camino: "imagenes-y-videos",
    cuando: "Tienes una idea vaga de una imagen",
    pegar: "Tu idea",
    recibes: "Una instrucción lista para la herramienta de imagen",
    herramienta: "Gemini o ChatGPT",
    titulo: "Describe la imagen que necesitas",
    descripcion: "Pasa de una idea vaga a una instrucción precisa para generar una imagen.",
    tema: "Imágenes y contenido visual",
    texto:
      "Quiero generar una imagen con IA, pero solo tengo una idea vaga. Ayúdame a convertirla en una instrucción precisa. Hazme preguntas sobre el uso, el estilo, los colores, el encuadre y lo que no debe aparecer. Cuando tengas suficiente información, escribe la instrucción final en un solo párrafo, lista para pegar en la herramienta. Mi idea es la siguiente.",
  },
  {
    slug: "mejora-una-foto-de-producto",
    camino: "imagenes-y-videos",
    cuando: "Tu foto no se ve bien para publicar",
    pegar: "La foto",
    recibes: "Una versión con fondo limpio y luz suave",
    herramienta: "Gemini",
    titulo: "Mejora una foto de producto",
    descripcion: "Pide cambios concretos sobre una foto que ya tienes.",
    tema: "Imágenes y contenido visual",
    texto:
      "Adjunto una foto de mi producto. Quiero una versión con fondo limpio, luz suave y un encuadre que se vea bien en redes sociales. No cambies la forma, el color ni el logo del producto. Si algo de lo que pido no es posible, dime qué alternativa tengo.",
  },
  {
    slug: "adapta-tu-cv-a-una-vacante",
    camino: "carrera-profesional",
    cuando: "Vas a aplicar a una vacante",
    pegar: "Tu hoja de vida y la oferta",
    recibes: "Palabras que faltan y un resumen con logros ajustados",
    herramienta: "Claude",
    aviso: SIN_DATOS,
    titulo: "Adapta tu hoja de vida a una vacante",
    descripcion: "Ajusta tu hoja de vida a lo que pide una oferta concreta.",
    tema: "Carrera y empleo",
    texto:
      "Voy a pegarte mi hoja de vida y una oferta de trabajo. Dime qué palabras clave de la oferta faltan en mi hoja de vida. Reescribe mi resumen profesional y mis tres logros principales para que respondan a lo que se pide. No inventes experiencia que no tengo y marca lo que cambiaste. Mi hoja de vida y la oferta son las siguientes.",
  },
  {
    slug: "practica-una-entrevista",
    camino: "carrera-profesional",
    cuando: "Tienes una entrevista cerca",
    pegar: "El cargo",
    recibes: "Diez preguntas con retroalimentación y un resumen",
    herramienta: "ChatGPT en modo voz",
    titulo: "Practica una entrevista",
    descripcion: "Simula una entrevista de trabajo y recibe comentarios de cada respuesta.",
    tema: "Carrera y empleo",
    texto:
      "Actúa como entrevistador para un cargo concreto. Hazme una pregunta a la vez y espera mi respuesta. Después de cada respuesta, dime qué estuvo bien, qué faltó y cómo la haría más sólida, con un ejemplo. Haz diez preguntas en total y al final dame un resumen con mis tres mejores y mis tres peores respuestas. El cargo es el siguiente.",
  },
  {
    slug: "prioriza-un-backlog",
    camino: "product-management",
    cuando: "La lista de pendientes creció demasiado",
    pegar: "La lista de ideas y tareas",
    recibes: "Qué hacer ya, qué validar y qué archivar",
    herramienta: "Claude",
    titulo: "Prioriza un backlog",
    descripcion: "Ordena una lista larga de tareas con criterios claros.",
    tema: "Producto y decisiones con evidencia",
    texto:
      "Te voy a pasar una lista de ideas y tareas de producto. Clasifícalas en lo que conviene hacer ya, lo que hay que validar primero y lo que se puede archivar. Explica tu criterio en una frase por cada elemento y dime qué información te faltó para decidir mejor. La lista es la siguiente.",
  },
  {
    slug: "convierte-entrevistas-en-una-decision",
    camino: "evidencia",
    cuando: "Tienes varias entrevistas sin analizar",
    pegar: "Las transcripciones",
    recibes: "Tres problemas con citas y una decisión sugerida con su riesgo",
    herramienta: "Claude",
    aviso: SIN_DATOS,
    titulo: "Convierte entrevistas en una decisión",
    descripcion: "Encuentra los problemas que más se repiten, cada uno con su cita.",
    tema: "Producto y decisiones con evidencia",
    texto:
      "Te voy a compartir las transcripciones de varias entrevistas con usuarios. Identifica los tres problemas que más se repiten. Para cada problema, cita textualmente al menos dos frases de entrevistados distintos y dime en cuántas entrevistas aparece. Si una afirmación no tiene una cita que la respalde, no la incluyas. Cierra con la decisión de producto que esto sugiere y el riesgo que tiene. Las transcripciones son las siguientes.",
  },
];
