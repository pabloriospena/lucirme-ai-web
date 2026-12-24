// Bloques del mapa de IA del equipo (Notion, Definición · Mapa de conocimiento de IA para equipos, 24 dic 2026, corte 1).
// Un bloque es un camino que ya existe, con su paso a paso y su laboratorio. Aquí no se escribe contenido nuevo y no va
// texto de pago, porque este repo es público. Textos en tú y con los signos de Reglas sección 1.
import { urlCamino, type Camino } from "./caminos.ts";
import { CAMINOS_VISIBLES } from "./caminos-con-ejemplos.ts";
import { nuevosVisibles } from "./caminos-nuevos.ts";
import { comoCamino } from "./caminos-nuevos-vista.ts";
import { labCaminoVisible, urlDelLab } from "./labs-camino.ts";

export interface Bloque {
  slug: string;
  titulo: string;
  resumen: string;
  url: string;
  pasos: { titulo: string; url: string }[];
  /** Dirección del laboratorio, si está encendido. */
  lab?: string;
}

const deCamino = (c: Camino): Bloque => ({
  slug: c.slug,
  titulo: c.titulo,
  resumen: c.enfoque,
  url: urlCamino(c),
  pasos: c.pasos.filter((p) => !p.proximamente).map((p) => ({ titulo: p.titulo, url: p.url })),
  lab: labCaminoVisible(c.slug) ? urlDelLab(c.slug) : undefined,
});

/** Los caminos publicados. En vista previa también los que aún no se publican. Se lee en cada petición. */
export const bloques = (): Bloque[] => [...CAMINOS_VISIBLES, ...nuevosVisibles().map(comoCamino)].map(deCamino);

/** Temas que una empresa puede necesitar y que hoy no tienen camino. Desde el mapa se solicitan. */
export const SIN_BLOQUE = {
  whatsapp: "IA en WhatsApp Business",
  copilot: "Copilot en tu trabajo",
  cartera: "Cartera y cobros al día",
  crm: "Tu CRM siempre al día",
  pedidos: "Pedidos sin digitar dos veces",
  seleccion: "Leer hojas de vida y entrevistar",
} as const;
export type Tema = keyof typeof SIN_BLOQUE;
export const esTema = (v: unknown): v is Tema => typeof v === "string" && Object.hasOwn(SIN_BLOQUE, v);

// De las palabras de la empresa a un bloque o a un tema sin bloque. El orden importa: el primero que acierta es el que
// se usa para una iniciativa del plan. El texto llega sin tildes y en minúsculas.
const REGLAS: { si: RegExp; bloque?: string; tema?: Tema }[] = [
  { si: /whatsapp/, tema: "whatsapp" },
  { si: /\bcartera\b|cobranza|\bcobros?\b/, tema: "cartera" },
  { si: /\bcrm\b/, tema: "crm" },
  { si: /\bpedidos?\b/, tema: "pedidos" },
  { si: /hojas? de vida|reclutamiento|seleccion de personal/, tema: "seleccion" },
  { si: /cotiz|\bpropuestas?\b/, bloque: "consulta-a-propuesta" },
  { si: /reunion|\bactas?\b/, bloque: "reuniones" },
  { si: /\bexcel\b|hojas? de calculo/, bloque: "excel-con-ia" },
  { si: /concilia|cuadr|\bcifras?\b/, bloque: "tus-cifras" },
  { si: /\bingresos\b|\begresos\b|\bgastos\b/, bloque: "ingresos-y-egresos" },
  { si: /\bcorreos?\b/, bloque: "correo-y-agenda" },
  { si: /\bdocumentos\b|\bmanuales\b|buscar informacion/, bloque: "asistente-documentos" },
  { si: /presentacion|diapositiva/, bloque: "presentaciones" },
  { si: /publicacion|calendario de contenido|redes sociales|campana/, bloque: "marketing" },
  { si: /\bvideos?\b|\breels?\b/, bloque: "videos-capcut" },
  { si: /\bdisen|\bcanva\b|piezas graficas/, bloque: "disenos-canva" },
  { si: /automatiz|preguntas (frecuentes|repetidas)|mismas preguntas|repetitiv|misma tarea/, bloque: "automatizar" },
  { si: /capacit|entrenamiento|induccion/, bloque: "preparar-clases" },
  { si: /\bcargos?\b/, bloque: "ia-y-tu-cargo" },
];

export const sinTildes = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Todo lo que nombra un texto, en el orden de las reglas y sin repetir. */
export const loQueNombra = (texto: string): { bloque?: string; tema?: Tema }[] => {
  const t = sinTildes(texto);
  return REGLAS.filter((r) => r.si.test(t)).map(({ bloque, tema }) => ({ bloque, tema }));
};

/** El bloque propio de la IA principal que dijo la empresa. */
export const IA_BLOQUE: Record<string, { bloque?: string; tema?: Tema }> = {
  claude: { bloque: "claude" },
  gemini: { bloque: "gemini-trabajo" },
  chatgpt: { bloque: "chatgpt-bien-usado" },
  copilot: { tema: "copilot" },
};

/** Los que sirven a cualquier equipo, con su razón. */
export const DE_TODOS = [
  { bloque: "ia-con-cuidado", por: "Antes de usar datos del trabajo, todo el equipo necesita saber qué no pegar." },
  { bloque: "escribir-sin-sonar-a-ia", por: "Todos escriben a clientes o compañeros." },
];

/** Proyectos guiados de la biblioteca que corresponden a un bloque. */
export const PLANTILLA_BLOQUE: Record<string, string> = { "base-y-contexto-claude": "claude" };
