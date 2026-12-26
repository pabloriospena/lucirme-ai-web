// Ruta personal sin IA (Personas, corte A, 17 dic 2026). Fuente: Notion, Definición · Flujo y plan para personas,
// secciones 3.2 (preguntas) y 3.3 (seis reglas). Misma respuesta, misma ruta, cero costo por persona.
// Pablo cambia las reglas pidiéndolo. Cuando haya un camino nuevo, se suma a su tema en CAMINOS_POR_TEMA.
// Desde el 24 dic 2026 la ruta usa los 45 caminos: nueve temas, un primer camino según en qué trabaja la persona
// y qué IA usa, y los demás del tema como lo que sigue.
// Textos en voz de la web: español neutro, tuteando. Nombres de caminos y pasos salen de caminos.ts y caminos-con-ejemplos.ts.
// Los caminos salen de caminos-45.ts y, desde el 19 dic 2026 (Plan con IA, cortes 1 y 2), los topes
// de los parámetros de Pablo (parametros.ts): cuántos caminos lleva la ruta (P3) y cuántos pasos por semana (P4).
import { esGratis, esPago, urlCamino, type Camino, type PasoCamino } from "./caminos.ts";
import { todosLosCaminos } from "./caminos-45.ts";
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

// Los seis temas de la web y tres de la ruta, en el orden de la tabla de la regla 1. `meta` arma la línea de por qué esta
// ruta. Los tres últimos son opciones de la pregunta 2 y no son temas del catálogo de recursos.
export const TEMAS_RUTA: { clave: string; tema: Tema | (string & {}); meta: string }[] = [
  { clave: "presentar", tema: TEMAS[0], meta: "presentar y comunicar mejor" },
  { clave: "estudiar", tema: TEMAS[1], meta: "estudiar e investigar con tus documentos" },
  { clave: "prompts", tema: TEMAS[2], meta: "usar la IA en tu día a día" },
  { clave: "imagenes", tema: TEMAS[3], meta: "crear imágenes y contenido visual" },
  { clave: "carrera", tema: TEMAS[4], meta: "avanzar en tu carrera" },
  { clave: "producto", tema: TEMAS[5], meta: "decidir con evidencia" },
  { clave: "automatizar", tema: "Automatizar tareas", meta: "automatizar tareas que se repiten" },
  { clave: "crear", tema: "Crear sin programar", meta: "crear sin programar" },
  { clave: "clientes", tema: "Clientes y negocio", meta: "conseguir clientes y ordenar tu negocio" },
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

// Los caminos de cada tema, en el orden en que se proponen.
export const CAMINOS_POR_TEMA: Record<string, string[]> = {
  presentar: ["presentaciones", "escribir-sin-sonar-a-ia"],
  estudiar: ["informacion-y-sintesis", "estudiar-para-un-examen", "asistente-documentos", "preparar-clases", "como-funciona-la-ia"],
  prompts: ["claude", "chatgpt-bien-usado", "gemini-trabajo", "que-ia-usar", "ia-con-cuidado", "correo-y-agenda", "reuniones", "decisiones-diarias"],
  imagenes: ["imagenes-y-videos", "fotos-con-ia", "videos-capcut", "voz-musica-avatar", "disenos-canva"],
  carrera: ["carrera-profesional", "certificados-gratis", "portafolio-ia", "ia-y-tu-cargo", "ingreso-extra"],
  producto: ["evidencia", "product-management", "tus-cifras", "excel-con-ia"],
  automatizar: ["automatizar", "agentes-en-el-celular", "agentes-desde-cero", "skills", "claude-duet",
    "informe-de-operacion", "inventario-al-dia", "procedimientos", "conciliar-pagos", "cartera-al-dia", "resumen-de-gastos", "hojas-de-vida", "dudas-de-nomina", "induccion"],
  crear: ["primera-herramienta", "claude-code", "antigravity", "web"],
  clientes: ["marketing", "consulta-a-propuesta", "que-la-ia-te-recomiende", "ingresos-y-egresos", "empresa-lista",
    "cotizaciones-en-minutos", "seguimiento-whatsapp", "informe-de-ventas", "textos-con-tu-voz", "mensajes-de-campana", "informe-de-campanas", "respuestas-del-equipo", "quejas-y-casos", "mensajes-despues-de-la-venta"],
};
/** Sirven a cualquier persona: se proponen aparte, sin depender de sus respuestas. */
export const PARA_TODOS = ["que-no-te-enganen", "que-sabe-la-ia-de-ti"];

// El camino de la IA que la persona ya usa. Sin respuesta, Claude.
const POR_IA: Record<string, string> = { chatgpt: "chatgpt-bien-usado", gemini: "gemini-trabajo", copilot: "que-ia-usar", ninguna: "ia-con-cuidado" };
const caminoDeIa = (ia?: string) => (ia && POR_IA[ia]) || "claude";

// El primer camino de cada tema según en qué trabaja. `otro` vale cuando no respondió la pregunta 1.
const PRIMERO: Record<string, { negocio: string; empresa: string; producto: string; buscando: string; otro: string }> = {
  presentar: { negocio: "presentaciones", empresa: "presentaciones", producto: "presentaciones", buscando: "presentaciones", otro: "presentaciones" },
  estudiar: { negocio: "asistente-documentos", empresa: "informacion-y-sintesis", producto: "informacion-y-sintesis", buscando: "estudiar-para-un-examen", otro: "informacion-y-sintesis" },
  imagenes: { negocio: "videos-capcut", empresa: "imagenes-y-videos", producto: "imagenes-y-videos", buscando: "imagenes-y-videos", otro: "imagenes-y-videos" },
  carrera: { negocio: "ingreso-extra", empresa: "ia-y-tu-cargo", producto: "portafolio-ia", buscando: "carrera-profesional", otro: "carrera-profesional" },
  producto: { negocio: "tus-cifras", empresa: "excel-con-ia", producto: "product-management", buscando: "evidencia", otro: "evidencia" },
  automatizar: { negocio: "automatizar", empresa: "automatizar", producto: "agentes-desde-cero", buscando: "automatizar", otro: "automatizar" },
  crear: { negocio: "primera-herramienta", empresa: "primera-herramienta", producto: "claude-code", buscando: "web", otro: "primera-herramienta" },
  clientes: { negocio: "marketing", empresa: "empresa-lista", producto: "consulta-a-propuesta", buscando: "ingreso-extra", otro: "marketing" },
};

// Regla 1. Tema a camino, con su "si además". En el día a día manda la IA que usa.
const caminosDeTema = (tema: string, r: Respuestas): string[] => {
  if (tema === "prompts") return [caminoDeIa(r.ia)];
  const primero = PRIMERO[tema]?.[(r.segmento as "negocio" | "empresa" | "producto" | "buscando") ?? "otro"];
  if (!primero) return [];
  if (tema === "estudiar" && r.ia === "claude") return [primero, "claude"];
  if (tema === "producto" && r.segmento === "producto") return [primero, "evidencia"];
  return [primero];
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
  // Regla 6. Sin un tema que dé camino, la ruta es la de la IA que usa.
  if (!lista.length) lista.push(caminoDeIa(r.ia));
  // Regla 3. Segmento.
  if (r.segmento === "buscando" && !r.temas.includes("carrera")) lista.splice(1, 0, "carrera-profesional");
  else if (r.segmento === "negocio" && r.temas.length === 1 && !lista.slice(0, 2).includes(caminoDeIa(r.ia))) lista.splice(1, 0, caminoDeIa(r.ia));
  return [...new Set(lista)].slice(0, max);
};

/** Qué proponer después de un camino: el resto de su tema, empezando por el que va detrás. Primero los temas elegidos. */
export const caminosDespues = (slug: string, temas: string[] = []): string[] => {
  const tiene = (t: string) => CAMINOS_POR_TEMA[t]?.includes(slug);
  const tema = temas.find(tiene) ?? Object.keys(CAMINOS_POR_TEMA).find(tiene);
  const lista = tema ? CAMINOS_POR_TEMA[tema] : PARA_TODOS;
  const i = lista.indexOf(slug);
  const delTema = [...lista.slice(i + 1), ...lista.slice(0, Math.max(i, 0))];
  // Después, lo de sus otros temas, para que siempre haya algo que seguir.
  const resto = (temas.length ? temas : ["prompts"]).flatMap((t) => CAMINOS_POR_TEMA[t] ?? []);
  return [...new Set([...delTema, ...resto])].filter((s) => s !== slug);
};

/** Lo que sigue a una ruta: los demás caminos de sus temas. */
export const siguientesDeRuta = (r: Respuestas): string[] => {
  const enRuta = new Set(caminosDeRuta(r));
  const temas = r.temas.length ? r.temas : r.segmento === "buscando" ? ["carrera"] : r.segmento === "negocio" ? ["clientes"] : ["prompts"];
  return [...new Set(temas.flatMap((t) => CAMINOS_POR_TEMA[t] ?? []))].filter((s) => !enRuta.has(s));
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
  const disponibles = todosLosCaminos();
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
  const deInicio = caminoDeIa(r.ia) === "claude" ? "Te armamos la ruta de Claude, el camino más completo." : "Te armamos la ruta según la IA que usas.";
  if (generica && !r.ritmo) return `${deInicio} Si respondes las preguntas, tu ruta se ajusta a ti.`;
  const metas = r.temas.map((t) => TEMAS_RUTA.find((x) => x.clave === t)!.meta);
  const tiempo = RITMOS.find((x) => x.clave === r.ritmo)?.texto.toLowerCase();
  const partes = [
    metas.length ? `quieres ${metas.join(" y ")}` : r.segmento === "buscando" ? "estás buscando trabajo o estudiando" : r.segmento === "negocio" ? "tienes tu negocio" : "",
    tiempo ? `le das ${tiempo} a la semana` : "",
  ].filter(Boolean);
  return partes.length ? `Porque ${partes.join(" y ")}.` : deInicio;
};

// Siguiente paso de la ruta: el primero sin aplicar, en el orden de la ruta. Con él, Mi cuenta sabe en qué semana va.
export const siguienteDeRuta = (ruta: Ruta, estados: Record<string, string> = {}) => {
  const i = ruta.pasos.findIndex((x) => estados[x.paso.slug] !== "aplicada");
  if (i < 0) return undefined;
  const paso = ruta.pasos[i];
  const semana = ruta.semanas.find((s) => s.pasos.includes(paso))?.n ?? 1;
  return { ...paso, indice: i, semana };
};
