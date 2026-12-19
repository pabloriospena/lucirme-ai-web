// Ruta personal sin IA (Personas, corte A, 17 dic 2026). Fuente: Notion, Definición · Flujo y plan para personas,
// secciones 3.2 (preguntas) y 3.3 (seis reglas). Misma respuesta, misma ruta, cero costo por persona.
// Pablo cambia las reglas pidiéndolo. Cuando haya un camino nuevo, se suma una fila a TEMAS_RUTA.
// Textos en voz de la web: español neutro, tuteando. Nombres de caminos y pasos salen de caminos.ts y caminos-con-ejemplos.ts.
// Desde el 19 dic 2026 (Plan con IA, cortes 1 y 2) los caminos se leen del catálogo único (catalogo.ts) y los topes
// de los parámetros de Pablo (parametros.ts): cuántos caminos lleva la ruta (P3) y cuántos pasos por semana (P4).
import { esGratis, esPago, urlCamino, type Camino, type PasoCamino } from "./caminos.ts";
import { caminosDelCatalogo } from "./catalogo.ts";
import { PARAMETROS, type Parametros } from "./parametros.ts";
import { TEMAS, type Tema } from "./temas.ts";

// ---------------------------------------------------------------------------------------------
// Las cinco preguntas (sección 3.2). La clave es lo que viaja en la dirección y se guarda.
// ---------------------------------------------------------------------------------------------

export const SEGMENTOS = [
  { clave: "negocio", texto: "Tengo mi negocio" },
  { clave: "empresa", texto: "Trabajo en una empresa" },
  { clave: "producto", texto: "Producto o proyectos" },
  { clave: "buscando", texto: "Estoy buscando trabajo o estudiando" },
] as const;

// Los seis temas de la web, en el orden de la tabla de la regla 1. `meta` arma la línea de por qué esta ruta.
export const TEMAS_RUTA: { clave: string; tema: Tema; meta: string }[] = [
  { clave: "presentar", tema: TEMAS[0], meta: "presentar y comunicar mejor" },
  { clave: "estudiar", tema: TEMAS[1], meta: "estudiar e investigar con tus documentos" },
  { clave: "prompts", tema: TEMAS[2], meta: "usar la IA en tu día a día" },
  { clave: "imagenes", tema: TEMAS[3], meta: "crear imágenes y contenido visual" },
  { clave: "carrera", tema: TEMAS[4], meta: "avanzar en tu carrera" },
  { clave: "producto", tema: TEMAS[5], meta: "decidir con evidencia" },
];

export const IAS = [
  { clave: "chatgpt", texto: "ChatGPT" },
  { clave: "claude", texto: "Claude" },
  { clave: "gemini", texto: "Gemini" },
  { clave: "copilot", texto: "Copilot" },
  { clave: "ninguna", texto: "Todavía ninguna" },
] as const;

// Regla 4: cuántos pasos por semana. Con más de 2 horas, el camino principal gratis va en una semana.
// Los números salen de parametros.ts (P4).
const POR_SEMANA = PARAMETROS.personas.pasosPorSemana;
export const RITMOS = [
  { clave: "15m", texto: "15 minutos", porSemana: POR_SEMANA["15m"] },
  { clave: "1h", texto: "1 hora", porSemana: POR_SEMANA["1h"] },
  { clave: "2h", texto: "Más de 2 horas", porSemana: POR_SEMANA["2h"] },
] as const;

export const MAX_TAREA = 300;

export interface Respuestas {
  segmento?: string;
  temas: string[];
  ia?: string;
  ritmo?: string;
}

const valido = <T extends { clave: string }>(lista: readonly T[], v: unknown) =>
  typeof v === "string" && lista.some((x) => x.clave === v) ? v : undefined;

// Las respuestas viajan en la dirección de Tu ruta (?s=&t=&ia=&r=), sin la tarea que quita tiempo, que nunca va en la URL.
export const leerRespuestas = (q: URLSearchParams | Record<string, unknown>): Respuestas => {
  const get = (k: string) => (q instanceof URLSearchParams ? q.get(k) : (q[k] as string | undefined)) ?? undefined;
  const temas = String(get("t") ?? "").split(",").filter((t) => TEMAS_RUTA.some((x) => x.clave === t));
  return {
    segmento: valido(SEGMENTOS, get("s")),
    temas: [...new Set(temas)].slice(0, 2),
    ia: valido(IAS, get("ia")),
    ritmo: valido(RITMOS, get("r")),
  };
};

export const parametros = (r: Respuestas) => {
  const p = new URLSearchParams();
  if (r.segmento) p.set("s", r.segmento);
  if (r.temas.length) p.set("t", r.temas.join(","));
  if (r.ia) p.set("ia", r.ia);
  if (r.ritmo) p.set("r", r.ritmo);
  return p.toString();
};

export const sinRespuestas = (r: Respuestas) => !r.segmento && !r.temas.length && !r.ia && !r.ritmo;

// ---------------------------------------------------------------------------------------------
// Las seis reglas (sección 3.3)
// ---------------------------------------------------------------------------------------------

// Regla 1. Tema a camino, con su "si además".
const caminosDeTema = (tema: string, r: Respuestas): string[] => {
  switch (tema) {
    case "presentar": return ["presentaciones"];
    case "estudiar": return r.ia === "claude" ? ["informacion-y-sintesis", "claude"] : ["informacion-y-sintesis"];
    case "prompts": return ["claude"];
    case "imagenes": return ["imagenes-y-videos"];
    case "carrera": return ["carrera-profesional"];
    case "producto": return r.segmento === "producto" ? ["product-management", "evidencia"] : ["evidencia"];
    default: return [];
  }
};

export const caminosDeRuta = (r: Respuestas, p: Parametros = PARAMETROS): string[] => {
  const max = p.personas.maxCaminos;
  const lista: string[] = [];
  const sumar = (slug: string) => { if (!lista.includes(slug)) lista.push(slug); };
  // Regla 2. El primer tema da el camino principal y el segundo, el segundo camino.
  for (const t of r.temas) caminosDeTema(t, r).forEach(sumar);
  // Si los dos temas dan el mismo camino, el segundo es el que sigue en la tabla.
  if (r.temas.length === 2 && lista.length < max) {
    const desde = TEMAS_RUTA.findIndex((x) => x.clave === r.temas[1]);
    for (let i = 1; i < TEMAS_RUTA.length && lista.length < max; i++) caminosDeTema(TEMAS_RUTA[(desde + i) % TEMAS_RUTA.length].clave, r).forEach(sumar);
  }
  // Regla 6. Sin un tema que dé camino, la ruta es Claude.
  if (!lista.length) lista.push("claude");
  // Regla 3. Segmento.
  if (r.segmento === "buscando" && !r.temas.includes("carrera")) lista.splice(1, 0, "carrera-profesional");
  else if (r.segmento === "negocio" && r.temas.length === 1 && !lista.slice(0, 2).includes("claude")) lista.splice(1, 0, "claude");
  return [...new Set(lista)].slice(0, max);
};

export interface PasoRuta { camino: Camino; paso: PasoCamino; numero: number; url: string }
export interface PagoRuta { camino: Camino; paso: PasoCamino; url: string }
export interface Semana { n: number; pasos: PasoRuta[]; pagos: PagoRuta[] }
export interface Ruta {
  respuestas: Respuestas;
  caminos: Camino[];
  pasos: PasoRuta[];
  semanas: Semana[];
  porque: string;
  // Sin una respuesta útil (regla 6): ruta de Claude y aviso de que mejora si responde.
  generica: boolean;
}

const numeroDe = (c: Camino, p: PasoCamino) => (c.base ?? 1) + c.pasos.indexOf(p);
// Regla 5. Solo gratis. El producto de pago de cada camino va al final de su tramo, con candado.
const gratisDe = (c: Camino) => c.pasos.filter((p) => esGratis(p) && !p.proximamente);
const pagoDe = (c: Camino) => c.pasos.find(esPago);

export const armarRuta = (r: Respuestas, p: Parametros = PARAMETROS): Ruta => {
  const disponibles = caminosDelCatalogo();
  const caminos = caminosDeRuta(r, p).map((s) => disponibles.find((c) => c.slug === s)).filter((c): c is Camino => Boolean(c));
  const porSemana = (r.ritmo && p.personas.pasosPorSemana[r.ritmo]) || 1;
  const pasos: PasoRuta[] = caminos.flatMap((c) => gratisDe(c).map((p) => ({ camino: c, paso: p, numero: numeroDe(c, p), url: p.url })));
  // Regla 4. Ritmo. Con más de 2 horas, cada camino gratis va en su semana.
  const grupos: PasoRuta[][] = porSemana === Infinity
    ? caminos.map((c) => pasos.filter((x) => x.camino === c))
    : Array.from({ length: Math.ceil(pasos.length / porSemana) }, (_, i) => pasos.slice(i * porSemana, (i + 1) * porSemana));
  const semanas: Semana[] = grupos.filter((g) => g.length).map((g, i) => ({
    n: i + 1,
    pasos: g,
    // El candado va en la semana donde termina el tramo gratis de su camino.
    pagos: caminos.filter((c) => {
      const ultimo = pasos.filter((x) => x.camino === c).at(-1);
      return ultimo && g.includes(ultimo) && pagoDe(c);
    }).map((c) => { const p = pagoDe(c)!; // Lleva a la vista previa o al camino, donde está el momento de pago del Mapa de cobro. Nunca directo a pagar.
      return { camino: c, paso: p, url: p.vistaPrevia ?? `${urlCamino(c)}#paso-actual` }; }),
  }));
  const generica = !r.temas.length && !r.segmento;
  return { respuestas: r, caminos, pasos, semanas, porque: porque(r, generica), generica };
};

const porque = (r: Respuestas, generica: boolean) => {
  if (generica && !r.ritmo) return "Te armamos la ruta de Claude, el camino más completo. Si respondes las preguntas, tu ruta se ajusta a ti.";
  const metas = r.temas.map((t) => TEMAS_RUTA.find((x) => x.clave === t)!.meta);
  const tiempo = RITMOS.find((x) => x.clave === r.ritmo)?.texto.toLowerCase();
  const partes = [
    metas.length ? `quieres ${metas.join(" y ")}` : r.segmento === "buscando" ? "estás buscando trabajo o estudiando" : r.segmento === "negocio" ? "tienes tu negocio" : "",
    tiempo ? `le das ${tiempo} a la semana` : "",
  ].filter(Boolean);
  return partes.length ? `Porque ${partes.join(" y ")}.` : "Te armamos la ruta de Claude, el camino más completo.";
};

// Siguiente paso de la ruta: el primero sin aplicar, en el orden de la ruta. Con él, Mi cuenta sabe en qué semana va.
export const siguienteDeRuta = (ruta: Ruta, estados: Record<string, string> = {}) => {
  const i = ruta.pasos.findIndex((x) => estados[x.paso.slug] !== "aplicada");
  if (i < 0) return undefined;
  const paso = ruta.pasos[i];
  const semana = ruta.semanas.find((s) => s.pasos.includes(paso))?.n ?? 1;
  return { ...paso, indice: i, semana };
};
