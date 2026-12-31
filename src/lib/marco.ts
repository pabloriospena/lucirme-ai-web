// Marco único con puerta por metas (31 dic 2026, aprobado para vista previa. Notion, Marco único de LuciRMe).
// La persona escribe su meta o elige una de cuatro y sale un plan de pasos, una ficha por paso.
// La meta se reconoce con palabras, sin IA y sin mandar el texto a ningún lado. Usa el mismo corte de palabras
// que la búsqueda de Lucki. Este archivo corre en el navegador, así que no lee precios ni datos del servidor.
import { normalizar, tokens } from "./chat-buscar.js";

export type Meta = "aprender" | "crear" | "ordenar" | "empresa";

export const METAS: Record<Meta, { nombre: string; linea: string }> = {
  aprender: { nombre: "Aprender IA", linea: "Para usarla en el trabajo que ya haces" },
  crear: { nombre: "Crear algo con IA", linea: "Tienes una idea de negocio" },
  ordenar: { nombre: "Ordenar lo tuyo", linea: "Tu plata, tu arriendo y tus metas" },
  empresa: { nombre: "Mi empresa o equipo", linea: "Que el trabajo salga mejor entre todos" },
};
export const esMeta = (m: unknown): m is Meta => typeof m === "string" && Object.hasOwn(METAS, m);

/** El camino gratis con el que arranca quien quiere aprender y no nombra un tema. */
export const CAMINO_BASE = "automatizar";

// Tema que la persona nombra y el camino que lo resuelve. El primero que coincide gana.
const TEMAS: [RegExp, string][] = [
  [/\bexcel\b|hoja de calculo|formulas?\b/, "excel-con-ia"],
  [/correo|agenda|bandeja|gmail|outlook/, "correo-y-agenda"],
  [/presentacion|presentaciones|diapositiva/, "presentaciones"],
  [/\bclaude\b/, "claude"],
  [/empleo|carrera|hoja de vida|curriculo|entrevista de trabajo/, "carrera-profesional"],
  [/imagen|video|\bfotos?\b/, "imagenes-y-videos"],
  [/reunion/, "reuniones"],
  [/informe|resumir|resumen|documentos largos|investigar/, "informacion-y-sintesis"],
  [/marketing|publicaciones|redes sociales/, "marketing"],
  [/product manager|producto digital|gestion de producto/, "product-management"],
];

export interface CaminoBuscable { slug: string; titulo: string; claves?: string }

// Palabras que aparecen en cualquier meta y no dicen de qué camino se trata.
const VACIAS = new Set(["quiero", "aprend", "usar", "trabaj", "hacer", "mejor", "primer", "camino", "negoci", "cosas", "tarea", "crear", "saber"]);

/** El camino cuyo nombre comparte más palabras con la meta. Sin ninguna en común no devuelve nada. */
export function caminoPorPalabras(texto: string, caminos: CaminoBuscable[]): string | undefined {
  const pide = new Set(tokens(texto).filter((t) => !VACIAS.has(t)));
  let mejor: { slug: string; n: number } | undefined;
  for (const c of caminos) {
    const n = new Set(tokens(`${c.titulo} ${c.claves ?? ""}`).filter((t) => pide.has(t))).size;
    if (n && (!mejor || n > mejor.n)) mejor = { slug: c.slug, n };
  }
  return mejor?.slug;
}

const limpiar = (t: string) => normalizar(t).replace(/\s+/g, " ").trim();

const temaDe = (x: string) => TEMAS.find(([r]) => r.test(x))?.[1];

/** A cuál de las cuatro metas se parece lo escrito. El orden decide cuando hay palabras de dos metas. */
export function metaDe(texto: string): Meta | undefined {
  const x = limpiar(texto);
  if (!x) return undefined;
  if (/\bidea\b|emprend|montar|\buna app\b|\bmi app\b|aplicacion|prototipo|startup|saas|vender mi/.test(x)) return "crear";
  if (/empresa|equipo|emplead|cotiza|proveedor|propuesta/.test(x)) return "empresa";
  if (temaDe(x) || /prompt|\bcurso|estudi|\bclases?\b/.test(x)) return "aprender";
  if (/\bplata\b|gasto|ahorr|arriend|arrend|\bmetas?\b|deuda|finanz|presupuesto|dinero|ejercicio|proposito/.test(x)) return "ordenar";
  if (/clientes|mi negocio/.test(x)) return "empresa";
  if (/\bcrear\b/.test(x)) return "crear";
  if (/aprend|trabajo|\bia\b|inteligencia artificial/.test(x)) return "aprender";
  return undefined;
}

export interface Plan {
  meta: Meta;
  /** Claves de las fichas, en orden. camino y completo se resuelven con el camino elegido. */
  ruta: string[];
  camino: string;
}

/**
 * El plan de una meta. Con meta ya elegida, el texto solo afina los pasos. Sin meta reconocida devuelve undefined
 * y la pantalla muestra las cuatro. conCompleto son los caminos que tienen camino completo a la venta.
 */
export function armarPlan(texto: string, elegida: Meta | undefined, caminos: CaminoBuscable[], conCompleto: string[]): Plan | undefined {
  const x = limpiar(texto);
  let meta = elegida ?? metaDe(x);
  const porPalabras = x ? caminoPorPalabras(x, caminos) : undefined;
  if (!meta && porPalabras) meta = "aprender";
  if (!meta) return undefined;
  // Si lo escrito es de otra meta, no afina los pasos de la elegida.
  const propio = !elegida || metaDe(x) === elegida ? x : "";
  if (meta === "aprender") {
    const nombrado = temaDe(propio) ?? (propio ? porPalabras : undefined);
    const camino = nombrado && caminos.some((c) => c.slug === nombrado) ? nombrado : CAMINO_BASE;
    return { meta, camino, ruta: conCompleto.includes(camino) ? ["camino", "completo", "premium"] : ["camino", "premium"] };
  }
  if (meta === "crear") return { meta, camino: "", ruta: ["herramienta", "idea", "prototipo", "probar"] };
  if (meta === "ordenar") {
    const ruta = /arriend|arrend|contrato/.test(propio)
      ? ["arriendo", "contrato", "plus"]
      : /\bmetas?\b|ahorr|proposito|ejercicio/.test(propio)
        ? ["metas", "plan-metas", "plus"]
        : ["alpeso", "alertas", "plus"];
    return { meta, camino: "", ruta };
  }
  const ruta = /cotiza|proveedor/.test(propio)
    ? ["comparador", "diagnostico", "autonomo"]
    : /propuesta/.test(propio)
      ? ["propuesta", "diagnostico", "autonomo"]
      : ["diagnostico", "autonomo", "asincrono"];
  return { meta, camino: "", ruta };
}

// Anclas de las tres puertas anteriores, para que un enlace ya compartido caiga en su lugar.
export const ANCLAS_ANTERIORES: Record<string, string> = {
  aprender: "meta-aprender",
  ordenar: "meta-ordenar",
  negocio: "meta-empresa",
  gratis: "meta-aprender",
  premium: "ficha-premium",
  plus: "ficha-plus",
  "al-peso": "ficha-alpeso",
  arriendo: "ficha-arriendo",
  metas: "ficha-metas",
  diagnostico: "ficha-diagnostico",
  plataforma: "ficha-autonomo",
  "en-vivo": "meta-empresa",
  comparador: "ficha-comparador",
  propuesta: "ficha-propuesta",
};
