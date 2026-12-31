// Cuentas del diagnóstico de uso de IA. Sin dependencias: las usan el servidor, el navegador y las pruebas.
// El informe que sale de aquí solo lleva sumas y promedios, nunca una respuesta de una persona.
import { AREA_IDS } from "./textos.ts";

export const HORAS = [0.5, 2, 6, 10];
/** Un área aparece sola con este número de respuestas, y el informe del equipo también. */
export const MINIMO_AREA = 5;
/** Una tarea aparece solo si la eligieron estas personas. */
export const MINIMO_TAREA = 3;
export const TOPE = { gratis: 30, completo: 200 } as const;
export type Plan = keyof typeof TOPE;

/** El camino de lucirme.com/recursos de cada tarea, en el mismo orden que las opciones. */
export const CAMINOS_TAREA: Record<string, string[]> = {
  ven: ["cotizaciones-en-minutos", "seguimiento-whatsapp", "informe-de-ventas"],
  mkt: ["textos-con-tu-voz", "mensajes-de-campana", "informe-de-campanas"],
  ope: ["informe-de-operacion", "inventario-al-dia", "procedimientos"],
  fin: ["conciliar-pagos", "cartera-al-dia", "resumen-de-gastos"],
  ser: ["respuestas-del-equipo", "quejas-y-casos", "mensajes-despues-de-la-venta"],
  tal: ["hojas-de-vida", "dudas-de-nomina", "induccion"],
};
export const urlCaminoTarea = (area: string, tarea: number) => {
  const slug = CAMINOS_TAREA[area]?.[tarea];
  return slug ? `/camino/${slug}` : "/recursos";
};

export interface Respuesta {
  area: string;
  freq: number; use: number; ctx: number; check: number; data: number;
  task: number; hours: number; block: number;
  /** Los 5 criterios del pedido escrito. Todo en falso si no hizo la práctica. */
  crit: boolean[];
  practiced: boolean;
  /** Tema de la pregunta propia, 0 a 4. Sin el texto. */
  theme: number;
}

export const puntaje = (r: Respuesta) => r.freq + r.use + r.ctx + r.check + r.data;
export const nivelDe = (p: number) => (p >= 13 ? 3 : p >= 10 ? 2 : p >= 5 ? 1 : 0);
const promedio = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const porcentaje = <T>(l: T[], f: (x: T) => boolean) => (l.length ? Math.round((l.filter(f).length / l.length) * 100) : 0);
const niveles = (l: Respuesta[]) => [0, 1, 2, 3].map((n) => l.filter((r) => nivelDe(puntaje(r)) === n).length);

export interface Grupo { id: string; n: number; score: number; dataOk: number; dims: number[]; practica: number | null; niveles: number[] }
export interface Tarea { area: string; task: number; horas: number; personas: number }
export interface Resumen { n: number; score: number; level: number; weekly: number; dataOk: number; horas: number }
export interface Insight { key: "data" | "gap" | "ctx" | "task"; n?: number; t?: number; say?: number; does?: number; area?: string; task?: number; h?: number }
export interface Informe extends Resumen {
  total: number;
  /** Menos de 5 respuestas: no se muestra nada más que el conteo. */
  bloqueado: boolean;
  unclear: number;
  niveles: number[];
  insight: Insight;
  tareas: Tarea[];
  plan: "auto" | "asinc";
  // Solo en el informe completo.
  say: number | null;
  does: number | null;
  crit: number[] | null;
  block: number[] | null;
  themes: number[] | null;
  grupos: Grupo[];
  ocultas: string[];
  mezcla: boolean;
  antes: Resumen | null;
}

const resumen = (l: Respuesta[]): Resumen => {
  const score = promedio(l.map(puntaje));
  return {
    n: l.length, score, level: nivelDe(score),
    weekly: porcentaje(l, (r) => r.freq >= 2), dataOk: porcentaje(l, (r) => r.data >= 2),
    horas: l.reduce((x, r) => x + HORAS[r.hours], 0),
  };
};

const grupo = (id: string, l: Respuesta[]): Grupo => {
  const hicieron = l.filter((r) => r.practiced);
  const s = resumen(l);
  return {
    id, n: l.length, score: s.score, dataOk: s.dataOk,
    dims: (["freq", "use", "ctx", "check", "data"] as const).map((k) => promedio(l.map((r) => r[k]))),
    practica: hicieron.length >= MINIMO_AREA ? promedio(hicieron.map((r) => r.crit.filter(Boolean).length)) : null,
    niveles: niveles(l),
  };
};

/**
 * Áreas con 5 respuestas o más, y las pequeñas juntas. Si las pequeñas juntas no llegan a 5, se les suma el área
 * visible más pequeña, para que nadie se pueda deducir restando del total.
 */
export const gruposPorArea = (l: Respuesta[]) => {
  const todas = AREA_IDS.map((id) => ({ id: id as string, l: l.filter((r) => r.area === id) })).filter((g) => g.l.length);
  const visibles = todas.filter((g) => g.l.length >= MINIMO_AREA);
  const pequenas = todas.filter((g) => g.l.length < MINIMO_AREA);
  let juntas = pequenas.flatMap((g) => g.l);
  if (juntas.length && juntas.length < MINIMO_AREA && visibles.length) {
    const menor = visibles.reduce((a, b) => (b.l.length < a.l.length ? b : a));
    visibles.splice(visibles.indexOf(menor), 1);
    pequenas.push(menor);
    juntas = juntas.concat(menor.l);
  }
  const mezcla = juntas.length >= MINIMO_AREA;
  const grupos = visibles.map((g) => grupo(g.id, g.l));
  if (mezcla) grupos.push(grupo("mix", juntas));
  return { grupos, ocultas: pequenas.map((g) => g.id), mezcla };
};

export const tareasTop = (l: Respuesta[]): Tarea[] => {
  const mapa = new Map<string, Tarea>();
  for (const r of l) {
    if (r.task > 2 || r.area === "otr") continue;
    const k = `${r.area}-${r.task}`;
    const t = mapa.get(k) ?? { area: r.area, task: r.task, horas: 0, personas: 0 };
    t.horas += HORAS[r.hours];
    t.personas += 1;
    mapa.set(k, t);
  }
  return [...mapa.values()].filter((t) => t.personas >= MINIMO_TAREA).sort((a, b) => b.horas - a.horas).slice(0, 4);
};

/** La primera decisión con la que abre el informe. */
const primera = (l: Respuesta[], say: number | null, does: number | null, tareas: Tarea[]): Insight => {
  const unclear = l.filter((r) => r.data < 2).length;
  if (l.length && unclear / l.length >= 0.3) return { key: "data", n: unclear, t: l.length };
  if (say !== null && does !== null && say - does >= 20) return { key: "gap", say, does };
  if (tareas.length) return { key: "task", area: tareas[0].area, task: tareas[0].task, h: tareas[0].horas };
  return { key: "ctx" };
};

export const armarInforme = (actual: Respuesta[], { invitados = 0, plan = "completo" as Plan, anterior = [] as Respuesta[] } = {}): Informe => {
  const vacio = { say: null, does: null, crit: null, block: null, themes: null, grupos: [], ocultas: [], mezcla: false, antes: null };
  const total = Math.max(invitados, actual.length);
  if (actual.length < MINIMO_AREA) {
    return {
      n: actual.length, total, bloqueado: true, score: 0, level: 0, weekly: 0, dataOk: 0, horas: 0, unclear: 0,
      niveles: [0, 0, 0, 0], insight: { key: "ctx" }, tareas: [], plan: "auto", ...vacio,
    };
  }
  const hicieron = actual.filter((r) => r.practiced);
  const hayPractica = hicieron.length >= MINIMO_AREA;
  const say = hayPractica ? porcentaje(hicieron, (r) => r.ctx >= 2) : null;
  const does = hayPractica ? porcentaje(hicieron, (r) => r.crit[1]) : null;
  const tareas = tareasTop(actual);
  const areas = gruposPorArea(actual);
  const base = {
    ...resumen(actual), total, bloqueado: false,
    unclear: actual.filter((r) => r.data < 2).length,
    niveles: niveles(actual),
    insight: primera(actual, say, does, tareas),
    tareas,
    plan: (areas.grupos.length >= 2 && resumen(actual).horas >= 40 ? "asinc" : "auto") as "auto" | "asinc",
  };
  if (plan === "gratis") return { ...base, ...vacio };
  return {
    ...base, say, does,
    crit: hayPractica ? [0, 1, 2, 3, 4].map((i) => porcentaje(hicieron, (r) => r.crit[i])) : null,
    block: [0, 1, 2, 3].map((i) => actual.filter((r) => r.block === i).length),
    themes: [0, 1, 2, 3, 4].map((i) => actual.filter((r) => r.theme === i).length),
    ...areas,
    antes: anterior.length >= MINIMO_AREA ? resumen(anterior) : null,
  };
};

/** Las acciones del plan de 30 días. La clave guarda el responsable aunque cambien las respuestas. */
export const accionesDe = (i: Informe): ("data" | "task" | "ctx")[] =>
  [...(i.unclear ? (["data"] as const) : []), ...(i.tareas.length ? (["task"] as const) : []), "ctx" as const];

/** Los 5 criterios, por palabras. Se usa cuando la IA no responde. */
export const rubrica = (texto: string): boolean[] => {
  const palabras = texto.trim().split(/\s+/).filter(Boolean).length;
  return [
    palabras >= 5 && /(escrib|haz|resum|crea|redact|analiz|compar|organiz|prepar|ayúdame|ayudame|dame|propon|propón|respond|write|make|summari|create|draft|analy|organi|help me|give me|reply)/i.test(texto),
    /(para |porque|client|jefe|equipo|soy |somos|trabajo en|contexto|for |because|customer|manager|team|i am|we are|context)/i.test(texto),
    /(lista|tabla|correo|email|mensaje|párrafo|parrafo|puntos|viñetas|palabras|líneas|lineas|corto|breve|tono|list|table|bullet|paragraph|short|tone|words|lines|message)/i.test(texto),
    /(ejemplo|como este|por ejemplo|example|like this|such as)/i.test(texto),
    /(\bsin\b|máximo|maximo|menos de|solo |evita|no ofrezc|no promet|no invent|\bmax|at most|don't|do not|without|only|avoid)/i.test(texto),
  ];
};

/** De qué habla la respuesta a la pregunta propia: cotizaciones, informes, clientes, pasar datos u otros. */
export const temaDe = (texto: string): number => {
  const temas = [/cotiz|propuest|presupuest|quote|proposal/i, /inform|report|resum|tablero|summar|dashboard/i, /client|responder|whatsapp|correo|mensaje|customer|repl|email|message/i, /datos|digit|excel|hoja|registr|data|typing|spreadsheet|inventar/i];
  const i = temas.findIndex((t) => t.test(texto));
  return i < 0 ? 4 : i;
};
