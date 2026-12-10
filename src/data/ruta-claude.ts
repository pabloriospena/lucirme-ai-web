// Camino Claude, ocho pasos (Pasos 0 a 7). Fuente: Notion, página Plan. Ruta Claude mejorada, sección 2,
// y Copies corregidos. Caminos Claude y Evidencia, para Web v2 (10 dic 2026).
// Hasta el Paso 4 es gratis. Desde el Paso 5 es de pago, 5 USD o 500 puntos por los tres.
// Aquí no hay precios escritos a mano. Se leen de oferta-caminos.ts, que sale de precios.ts y de Reglas sección 3.
// Los Pasos 5 a 7 solo llevan una vista previa. El contenido completo es de pago y no va al repositorio.
export type EstadoPasoClaude = "disponible" | "vista-previa";
export type AccesoPasoClaude = "gratis" | "pago";

export interface PasoClaude {
  numero: number;
  slug: string;
  titulo: string;
  etiqueta: string;
  /** Solo los pasos disponibles llevan descripción. Los demás no muestran contenido sin aprobar. */
  descripcion?: string;
  acceso: AccesoPasoClaude;
  estado: EstadoPasoClaude;
  href: string;
  /** Solo los pasos de pago. Es lo único del paso que se publica. */
  vistaPrevia?: VistaPreviaClaude;
}

export interface VistaPreviaClaude {
  subtitulo: string;
  idea: string;
  ejemplo: string;
  nota?: string;
}

/** Herramientas. "probado" solo se marca cuando se probó de punta a punta. */
export const HERRAMIENTAS_CLAUDE = {
  probado: ["Claude", "Google Drive", "Notion"],
  mismaLogicaSinProbar: ["OneDrive", "Microsoft 365"],
};

/** Primer paso de pago de LuciRMe AI: desde aquí el camino se bloquea. No tiene que ver con el plan de Claude. */
export const PRIMER_PASO_DE_PAGO = 5;

/** Único paso que pide un plan de pago de Claude (tareas programadas). */
export const PASO_CON_PLAN_DE_CLAUDE = 7;

/** Guía que enlaza el Paso 4 y el hub. Es el antiguo Paso 1, que se conserva sin repetirlo. */
export const GUIA_PROMPT = { slug: "ruta-claude-prompt", href: "/ruta-claude/prompt", titulo: "El prompt es el contexto" };

const slugPaso = (n: number) => `ruta-claude-paso-${n}`;

export const RUTA_CLAUDE_DATA: PasoClaude[] = [
  {
    numero: 0,
    slug: slugPaso(0),
    titulo: "Tu primera conversación con Claude",
    etiqueta: "Empezar bien",
    descripcion: "Dejas Claude listo, haces una primera tarea con un texto tuyo y sabes qué datos no pegar.",
    acceso: "gratis",
    estado: "disponible",
    href: "/ruta-claude/paso-0",
  },
  {
    numero: 1,
    slug: slugPaso(1),
    titulo: "Claude de escritorio, ventajas y desventajas",
    etiqueta: "Claude de escritorio",
    descripcion: "Decides si te conviene usar Claude desde la app de escritorio o desde el navegador, con sus ventajas y desventajas a la vista.",
    acceso: "gratis",
    estado: "disponible",
    href: "/ruta-claude/paso-1",
  },
  {
    numero: 2,
    slug: slugPaso(2),
    titulo: "Qué es un proyecto",
    etiqueta: "Un lugar para tu trabajo",
    descripcion: "Entiendes qué es un proyecto, creas uno vacío y lo usas con una primera tarea.",
    acceso: "gratis",
    estado: "disponible",
    href: "/ruta-claude/paso-2",
  },
  {
    numero: 3,
    slug: slugPaso(3),
    titulo: "Skills y plugins, qué son",
    etiqueta: "Skills y plugins",
    descripcion: "Entiendes qué es un skill y qué es un plugin, en qué se diferencian de un proyecto y dónde los encuentras.",
    acceso: "gratis",
    estado: "disponible",
    href: "/ruta-claude/paso-3",
  },
  {
    numero: 4,
    slug: slugPaso(4),
    titulo: "Prompt, instrucciones y contexto",
    etiqueta: "Que Claude te conozca",
    descripcion:
      "Separas lo que pides hoy, lo que Claude debe seguir siempre y lo que Claude debe leer, y dejas un proyecto con instrucciones escritas por el propio Claude.",
    acceso: "gratis",
    estado: "disponible",
    href: "/ruta-claude/paso-4",
  },
  {
    numero: 5,
    slug: slugPaso(5),
    titulo: "Contexto con conectores",
    etiqueta: "Claude actúa",
    acceso: "pago",
    estado: "vista-previa",
    href: "/ruta-claude/paso-5",
    vistaPrevia: {
      subtitulo: "Conectas una herramienta que ya usas para que Claude lea tus documentos sin que los pegues cada vez.",
      idea: "Un conector es un permiso para que Claude lea, y a veces escriba, en las herramientas donde ya vive tu trabajo. Sin conector, Claude solo ve lo que le pegas o le subes.",
      ejemplo: "Camila conecta su carpeta de Drive. Ya no pega las notas. Claude las lee y arma el resumen con las tres partes. Es un caso inventado.",
      nota: "Los conectores están en todos los planes de Claude. El modo de investigación de este paso pide un plan de pago.",
    },
  },
  {
    numero: 6,
    slug: slugPaso(6),
    titulo: "Artefactos",
    etiqueta: "Claude actúa",
    acceso: "pago",
    estado: "vista-previa",
    href: "/ruta-claude/paso-6",
    vistaPrevia: {
      subtitulo: "Conviertes una respuesta en un entregable que puedes editar, compartir y volver a abrir.",
      idea: "Un artefacto es algo que Claude hace para ti y que podrías poner delante de otra persona. Un documento, una presentación, un tablero o una herramienta pequeña.",
      ejemplo: "Camila pide el resumen como documento, le cambia un título y lo comparte con su socia. Es un caso inventado.",
    },
  },
  {
    numero: 7,
    slug: slugPaso(7),
    titulo: "Tareas programadas",
    etiqueta: "Claude actúa",
    acceso: "pago",
    estado: "vista-previa",
    href: "/ruta-claude/paso-7",
    vistaPrevia: {
      subtitulo: "Dejas escrita una tarea que repites cada semana para que Claude la haga igual cada vez y te la entregue lista.",
      idea: "Hasta aquí Claude respondía cuando le escribías. Con una tarea programada, Claude trabaja a la hora que le dices, aunque tú no estés.",
      ejemplo: "Camila programa su resumen para los viernes y el borrador la espera cuando termina la semana. Es un caso inventado.",
      nota: "Este paso pide un plan de pago de Claude.",
    },
  },
];

export const pasoClaude = (n: number) => RUTA_CLAUDE_DATA.find((p) => p.numero === n)!;
/** Slugs válidos para guardar progreso de este camino. */
export const SLUGS_RUTA_CLAUDE = [...RUTA_CLAUDE_DATA.map((p) => p.slug), GUIA_PROMPT.slug];
