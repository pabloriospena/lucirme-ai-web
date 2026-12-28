// Plan personalizado de LuciRMe Teams armado con Gemini (decisión de Pablo del 15 dic 2026).
// Si la IA no responde, falla o pasa del tiempo, la empresa recibe el plan base por sector y lo ve marcado así.
// La IA elige proyectos guiados solo de la biblioteca publicada y conectores solo del catálogo. No inventa ninguno.
// Lee solo lo que la empresa escribió en la bienvenida. No hay documentos: la subida sigue cerrada.
// Desde el 19 dic 2026 (Plan con IA, cortes 1 y 2) los conectores se leen del catálogo único (catalogo.ts, P9) y el
// tamaño del plan de los parámetros de Pablo (parametros.ts, T5).
import { AREAS, type Area } from "../data/empresas-teams.ts";
import { conectoresDelCatalogo } from "../data/catalogo.ts";
import { PARAMETROS, type Parametros } from "../data/parametros.ts";
import {
  esArea, esFase, FASES, IAS, ORDEN_FASES, PLANES_IA, SECTORES, texto,
  type Armado, type Contexto, type Fase, type Iniciativa, type Plan,
} from "./empresas.ts";

// Los conectores que la IA puede proponer: solo los del catálogo (P9).
const CONECTORES = conectoresDelCatalogo();

export const MODELO_GEMINI = (process.env.GEMINI_MODELO || "gemini-2.5-flash").trim();
// Menos que el máximo de una función de Vercel, para que siempre alcance a guardar el plan base.
const ESPERA_MS = 50_000;

const nombreArea = (a: Area) => AREAS.find((x) => x.clave === a)?.nombre ?? a;
const nuevoId = () => Math.random().toString(36).slice(2, 10);

// Lo que contó la empresa, en texto para el modelo.
export const resumenEmpresa = (c: Contexto) => {
  const o = c.onboarding;
  const tareas = Object.entries(o.tareas ?? {}).map(([a, t]) => `- ${nombreArea(a as Area)}: ${t}`);
  const herramientas = (o.herramientas ?? []).map((h) => CONECTORES.find((x) => x.clave === h)?.nombre).filter(Boolean);
  return [
    `Empresa: ${c.empresa.nombre}. País: ${c.empresa.pais}. Personas en el equipo: ${c.empresa.personas}.`,
    `Sector: ${o.sector ? SECTORES[o.sector] : "sin dato"}. A qué se dedica: ${o.queHace || "sin dato"}.`,
    o.web ? `Web: ${o.web}` : "",
    `IA principal: ${o.ia ? IAS[o.ia] : "sin dato"}. Plan de esa IA: ${o.planIa ? PLANES_IA[o.planIa] : "sin dato"}.`,
    `Herramientas que ya usan: ${herramientas.length ? herramientas.join(", ") : "sin dato"}.`,
    "Tareas que repiten cada semana, por área, con lo que les toma:",
    tareas.length ? tareas.join("\n") : "- No contaron tareas.",
    `Meta a 90 días: ${o.meta || "sin dato"}.`,
    o.camino ? `Llegaron desde el camino paso a paso ${o.camino} y pueden empezar por ahí.` : "",
  ].filter(Boolean).join("\n");
};

const reglas = (c: Contexto) => `Eres el consultor de adopción de IA de LuciRMe Teams para pymes de Latinoamérica.
Armas un plan de adopción de IA para una empresa con lo que ella misma contó. Escribe en español latino neutro, con tú, claro y concreto.
Reglas de redacción para todos los textos. Solo puntos, comas, signos de interrogación y de admiración. Sin comillas, dos puntos, paréntesis ni guiones largos. Sin frases de plantilla ni moralejas.
Nunca inventes datos de la empresa, clientes, cifras ni resultados. Si algo no lo contaron, no lo afirmes.
Cada iniciativa sale de una tarea que la empresa nombró, en su área, y repite el tiempo que dijeron que toma hoy. Si no nombraron tareas, propón iniciativas de arranque prudentes y deja tarea y tiempoHoy vacíos.
Las iniciativas usan la IA principal de la empresa por su nombre. Si no tienen ninguna, sugiere empezar con la versión gratis de una sin pagar nada todavía.
Fases válidas, en orden. ${ORDEN_FASES.map((f) => `${f} es ${FASES[f]}`).join(". ")}.
Áreas válidas. ${AREAS.map((a) => `${a.clave} es ${a.nombre}`).join(". ")}.
Proyectos guiados de la biblioteca, usa solo estos slugs y solo si encajan. ${c.plantillas.map((p) => `${p.slug} es ${p.titulo}. ${p.intro.slice(0, 300)}`).join(" | ") || "La biblioteca está vacía, deja proyectos vacío."}
Conectores del catálogo, usa solo estas claves. ${CONECTORES.map((x) => `${x.clave} es ${x.nombre}`).join(". ")}.`;

const esquemaIniciativa = {
  type: "OBJECT",
  properties: {
    area: { type: "STRING", enum: AREAS.map((a) => a.clave) },
    titulo: { type: "STRING" },
    tarea: { type: "STRING" },
    tiempoHoy: { type: "STRING" },
    como: { type: "STRING" },
    fase: { type: "STRING", enum: ORDEN_FASES },
  },
  required: ["area", "titulo", "tarea", "tiempoHoy", "como", "fase"],
};

const esquemaPlan = {
  type: "OBJECT",
  properties: {
    contexto: { type: "STRING" },
    iniciativas: { type: "ARRAY", items: esquemaIniciativa },
    proyectos: {
      type: "ARRAY",
      items: { type: "OBJECT", properties: { slug: { type: "STRING" }, fase: { type: "STRING", enum: ORDEN_FASES }, por: { type: "STRING" } }, required: ["slug", "fase", "por"] },
    },
    conectores: {
      type: "ARRAY",
      items: { type: "OBJECT", properties: { clave: { type: "STRING" }, por: { type: "STRING" } }, required: ["clave", "por"] },
    },
    primeraVictoria: { type: "STRING" },
  },
  required: ["contexto", "iniciativas", "proyectos", "conectores", "primeraVictoria"],
};

type Opciones = { apiKey?: string; modelo?: string; fetch?: typeof fetch; espera?: number; parametros?: Parametros };

// Una llamada a Gemini que devuelve JSON con el esquema pedido, o lanza un error.
const llamarGemini = async (sistema: string, pedido: string, esquema: object, o: Opciones) => {
  const apiKey = o.apiKey ?? process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("sin-llave");
  const modelo = o.modelo ?? MODELO_GEMINI;
  const r = await (o.fetch ?? fetch)(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelo)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    signal: AbortSignal.timeout(o.espera ?? ESPERA_MS),
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: sistema }] },
      contents: [{ role: "user", parts: [{ text: pedido }] }],
      generationConfig: { temperature: 0.4, responseMimeType: "application/json", responseSchema: esquema },
    }),
  });
  if (!r.ok) throw new Error(`gemini-${r.status}`);
  const j = await r.json();
  const t = j?.candidates?.[0]?.content?.parts?.map((p: any) => p?.text ?? "").join("") ?? "";
  return { datos: JSON.parse(t), modelo };
};

// Quita los signos que las reglas de la web no permiten en textos publicados.
const sinSignos = (s: string) => s.replace(/[“”"«»()]/g, "").replace(/\s*[—–]\s*/g, ", ").replace(/:\s/g, ". ").replace(/[ \t]+/g, " ").trim();
const limpio = (v: unknown, max: number) => sinSignos(texto(v, max * 2)).slice(0, max);

export const limpiarIniciativa = (v: any): Iniciativa | undefined => {
  if (!v || typeof v !== "object" || !esArea(v.area) || !esFase(v.fase)) return undefined;
  const titulo = limpio(v.titulo, 140), como = limpio(v.como, 800);
  if (!titulo || !como) return undefined;
  return { id: nuevoId(), area: v.area, titulo, tarea: limpio(v.tarea, 400), tiempoHoy: limpio(v.tiempoHoy, 80), como, fase: v.fase };
};

// Lo que devuelve la IA pasa por aquí antes de guardarse. Lo que no cumple se descarta.
export const limpiarPlan = (v: any, c: Contexto, p: Parametros = PARAMETROS): Plan | undefined => {
  if (!v || typeof v !== "object") return undefined;
  const contexto = sinSignos(texto(v.contexto, 6000));
  const iniciativas = (Array.isArray(v.iniciativas) ? v.iniciativas : []).map(limpiarIniciativa).filter(Boolean).slice(0, p.teams.maxIniciativas) as Iniciativa[];
  if (!contexto || iniciativas.length === 0) return undefined;
  const slugs = new Set(c.plantillas.map((p) => p.slug));
  const proyectos = (Array.isArray(v.proyectos) ? v.proyectos : [])
    .filter((x: any) => x && slugs.has(x.slug) && esFase(x.fase))
    .filter((x: any, i: number, a: any[]) => a.findIndex((y) => y.slug === x.slug) === i)
    .map((x: any) => ({ slug: x.slug as string, fase: x.fase as Fase, por: limpio(x.por, 300) }));
  const conectores = (Array.isArray(v.conectores) ? v.conectores : [])
    .filter((x: any) => x && CONECTORES.some((k) => k.clave === x.clave))
    .filter((x: any, i: number, a: any[]) => a.findIndex((y) => y.clave === x.clave) === i)
    .slice(0, 5)
    .map((x: any) => ({ clave: x.clave as string, por: limpio(x.por, 300) }));
  const primeraVictoria = limpio(v.primeraVictoria, 400);
  return { contexto, iniciativas, fases: [...ORDEN_FASES], proyectos, conectores, primeraVictoria: primeraVictoria || base(c, p).primeraVictoria };
};

// Iniciativas de arranque por área, para el plan base. Ejemplos de trabajo, no resultados.
const BASE_AREA: Record<Area, { titulo: string; como: string }> = {
  ventas: { titulo: "Cotizaciones y seguimiento con una plantilla de IA", como: "Armen una plantilla de cotización y un mensaje de seguimiento con la IA, pruébenlos con tres clientes reales esta semana y anoten cuánto tardan." },
  marketing: { titulo: "Calendario de contenido con la IA", como: "Den a la IA el tono de la marca y tres publicaciones que funcionaron. Pídanle ideas para dos semanas y que una persona las revise antes de publicar." },
  operaciones: { titulo: "Informe semanal sin copiar y pegar", como: "Escojan el informe que más se repite, pásenle a la IA los datos de una semana y comparen el resultado con el que hacen a mano." },
  finanzas: { titulo: "Conciliación y resumen de gastos asistidos", como: "Usen la IA para ordenar un extracto o una lista de gastos y armar el resumen del mes. Una persona revisa cada cifra antes de usarla." },
  servicio: { titulo: "Respuestas a las preguntas frecuentes", como: "Reúnan las diez preguntas que más llegan y armen con la IA respuestas en el tono de la empresa. El equipo las ajusta y las usa como base." },
  talento: { titulo: "Descripciones de cargo y bienvenida", como: "Con la IA, armen una descripción de cargo y una guía de primer día a partir de lo que ya tienen. Quien lidera el área las revisa." },
};

const nombreIa = (c: Contexto) => (c.onboarding.ia && c.onboarding.ia !== "ninguna" ? IAS[c.onboarding.ia] : "la IA que elijan");

// Plan base por sector. Sirve cuando la IA no responde o cuando la empresa saltó casi toda la bienvenida.
const base = (c: Contexto, p: Parametros = PARAMETROS): Plan => {
  const o = c.onboarding;
  const conTareas = Object.entries(o.tareas ?? {}).filter(([a, t]) => esArea(a) && t) as [Area, string][];
  const areas: [Area, string][] = conTareas.length ? conTareas : [["operaciones", ""], ["ventas", ""]];
  const iniciativas = areas.slice(0, p.teams.maxIniciativas).map(([area, tarea], i): Iniciativa => ({
    id: nuevoId(), area, titulo: BASE_AREA[area].titulo, tarea: texto(tarea, 400), tiempoHoy: "",
    como: `${BASE_AREA[area].como} Háganlo en ${nombreIa(c)}.`,
    fase: i === 0 ? "exploracion" : i === 1 ? "piloto" : "adopcion",
  }));
  const conectores = [...new Set([...(o.herramientas ?? []), "asistentes-ia"])]
    .map((clave) => CONECTORES.find((x) => x.clave === clave))
    .filter((x) => x !== undefined)
    .slice(0, 4)
    .map((x) => ({ clave: x!.clave, por: x!.para }));
  const contexto = [
    `${c.empresa.nombre} es una empresa de ${o.sector ? SECTORES[o.sector].toLowerCase() : "sector sin definir"} en ${c.empresa.pais}, con ${c.empresa.personas} personas en el equipo.`,
    o.queHace ? `Se dedica a ${o.queHace.replace(/\.$/, "")}.` : "",
    o.web ? `Su web es ${o.web}.` : "",
    `Trabaja con ${nombreIa(c)}.`,
    conTareas.length ? `Las tareas que más tiempo le quitan hoy son ${conTareas.map(([a, t]) => `en ${nombreArea(a)}, ${t.replace(/\.$/, "")}`).join("; ")}.` : "",
    o.meta ? `Su meta a 90 días es ${o.meta.replace(/\.$/, "")}.` : "",
    "Completen este documento con sus clientes, su tono y lo que no se debe decir. Es el contexto que la IA lee antes de cada trabajo.",
  ].filter(Boolean).join("\n\n");
  return {
    contexto: sinSignos(contexto),
    iniciativas,
    fases: [...ORDEN_FASES],
    proyectos: c.plantillas.slice(0, 1).map((p) => ({ slug: p.slug, fase: "exploracion" as Fase, por: "Es la base para que la IA conozca la empresa antes de cualquier tarea." })),
    conectores,
    primeraVictoria: `Cada persona elige una tarea de esta semana, la hace con ${nombreIa(c)} y cuenta en una línea cuánto tardó antes y cuánto después.`,
  };
};
export { base as planBase };

// Arma el plan. Siempre devuelve uno: si Gemini falla, el plan base.
export const armarConGemini = async (c: Contexto, o: Opciones = {}): Promise<Armado & { fallo?: string }> => {
  try {
    const { datos, modelo } = await llamarGemini(reglas(c), `Arma el plan para esta empresa.
Devuelve el documento de contexto de la empresa en una página, de ${(o.parametros ?? PARAMETROS).teams.minIniciativas} a ${(o.parametros ?? PARAMETROS).teams.maxIniciativas} iniciativas, los proyectos guiados que encajan con su fase, de 2 a 4 conectores y una primera victoria de la semana 1, que es una sola tarea corta que cada persona puede hacer y contar antes de 7 días.

${resumenEmpresa(c)}`, esquemaPlan, o);
    const plan = limpiarPlan(datos, c, o.parametros);
    if (!plan) throw new Error("respuesta-invalida");
    return { plan, origen: "ia", modelo };
  } catch (e) {
    return { plan: base(c, o.parametros), origen: "base", modelo: "", fallo: e instanceof Error ? e.message : "error" };
  }
};

// Otra versión de una iniciativa. undefined si la IA no responde: se queda la anterior.
export const otraIniciativaConGemini = async (c: Contexto, plan: Plan, actual: Iniciativa, o: Opciones = {}) => {
  try {
    const otras = plan.iniciativas.filter((x) => x.id !== actual.id).map((x) => `- ${x.titulo}`).join("\n");
    const { datos } = await llamarGemini(reglas(c), `Propón otra versión de esta iniciativa, distinta y para la misma área y tarea.
Iniciativa actual. ${actual.titulo}. ${actual.como}
Área ${actual.area}. Tarea ${actual.tarea || "sin tarea nombrada"}. Tiempo hoy ${actual.tiempoHoy || "sin dato"}.
No repitas estas otras iniciativas del plan.
${otras || "- Ninguna"}

${resumenEmpresa(c)}`, esquemaIniciativa, o);
    return limpiarIniciativa({ ...datos, area: actual.area, fase: esFase(datos?.fase) ? datos.fase : actual.fase });
  } catch {
    return undefined;
  }
};
