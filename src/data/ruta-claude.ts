// Ruta Claude, ocho pasos (Pasos 0 a 7). Fuente: Notion, página Plan. Ruta Claude mejorada, sección 2.
// Hasta el Paso 4 es gratis con registro. Desde el Paso 5 es de pago o se desbloquea invitando.
// Aquí no hay precios ni fechas. Los precios se leen de Reglas sección 3 o de Hotmart.
// Pablo aprobó los Pasos 1 y 3 el 5 dic 2026. Los Pasos 5, 6 y 7 solo llevan título y van como Próximamente.
export type EstadoPasoClaude = "disponible" | "proximamente";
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
    estado: "proximamente",
    href: "/ruta-claude/paso-5",
  },
  {
    numero: 6,
    slug: slugPaso(6),
    titulo: "Artefactos",
    etiqueta: "Claude actúa",
    acceso: "pago",
    estado: "proximamente",
    href: "/ruta-claude/paso-6",
  },
  {
    numero: 7,
    slug: slugPaso(7),
    titulo: "Tareas programadas",
    etiqueta: "Claude actúa",
    acceso: "pago",
    estado: "proximamente",
    href: "/ruta-claude/paso-7",
  },
];

export const pasoClaude = (n: number) => RUTA_CLAUDE_DATA.find((p) => p.numero === n)!;
/** Slugs válidos para guardar progreso de esta ruta. */
export const SLUGS_RUTA_CLAUDE = [...RUTA_CLAUDE_DATA.map((p) => p.slug), GUIA_PROMPT.slug];
