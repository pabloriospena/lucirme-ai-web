// Entrada paso a paso de Premium Plus. Paso 1, elegir qué ordenar (/premium/empezar). Paso 2, la primera acción en esa
// herramienta. Paso 3, lo que sigue. Los pasos 2 y 3 salen en la tarjeta del recorrido guiado (scripts/recorrido.ts).
// Metas tiene su propio paso a paso, así que de ahí en adelante lo lleva Metas.

export const CLAVE_PLUS = "lucirme-recorrido-plus";
export const RUTA_EMPEZAR = "/premium/empezar";
/** Lo manda una herramienta cuando la persona guarda algo. Con eso se pasa del paso 2 al 3. */
export const EVENTO_ANOTADO = "lucirme:anotado";
export const TOTAL_PASOS = 3;

export interface PasoHerramienta {
  texto: string;
  /** Selectores de lo que se marca. Vale el primero que se vea. */
  marca: string[];
}

export interface Herramienta {
  nombre: string;
  opcion: string;
  detalle: string;
  ruta: string;
  /** Sin pasos, la herramienta trae su propia guía. */
  pasos?: {
    2: PasoHerramienta;
    3: PasoHerramienta;
    /** Cómo se sabe que hizo la primera acción. El evento lo manda la herramienta y el selector ya está en la página. */
    hecho: { evento: string } | { selector: string };
  };
}

export const HERRAMIENTAS = {
  gastos: {
    nombre: "Al Peso",
    opcion: "Mis gastos",
    detalle: "Ver en qué se va la plata del mes.",
    ruta: "/al-peso/tablero",
    pasos: {
      2: { texto: "Anota un pago que haces cada mes. Toca una sugerencia, como el arriendo.", marca: ["[data-nueva]", '[data-paso="obl"]'] },
      3: { texto: "Quedó anotado. Lo que sigue es un gasto de hoy, en la pestaña de gastos.", marca: ['[data-paso="gas"]'] },
      hecho: { evento: EVENTO_ANOTADO },
    },
  },
  arriendo: {
    nombre: "Arriendo al Día",
    opcion: "Mi arriendo",
    detalle: "Saber las fechas de tu contrato y cuánto puede subir.",
    ruta: "/arriendo-al-dia/crear",
    pasos: {
      2: { texto: "Sube el contrato firmado, en PDF, Word o fotos, y toca Leer mi contrato.", marca: ["#contrato"] },
      3: { texto: "Este es tu contrato leído. Lo que sigue es revisar la fecha límite para avisar.", marca: ["#resultado"] },
      hecho: { selector: "#resultado" },
    },
  },
  metas: {
    nombre: "Metas y propósitos",
    opcion: "Mis metas",
    detalle: "Elegir qué lograr este año y seguirlo.",
    ruta: "/metas",
  },
} satisfies Record<string, Herramienta>;

export type ClaveHerramienta = keyof typeof HERRAMIENTAS;
export const esHerramienta = (x: unknown): x is ClaveHerramienta => typeof x === "string" && Object.hasOwn(HERRAMIENTAS, x);

export interface GuiaPlus { herramienta: ClaveHerramienta; paso: 2 | 3; saltado: boolean }

export function leerGuia(texto: string | null): GuiaPlus | null {
  try {
    const g = JSON.parse(texto ?? "null");
    return esHerramienta(g?.herramienta) ? { herramienta: g.herramienta, paso: g.paso === 3 ? 3 : 2, saltado: g.saltado === true } : null;
  } catch {
    return null;
  }
}

/** La guía que toca en esta página, o nada si no es la herramienta elegida o la persona la saltó. */
export function guiaEn(g: GuiaPlus | null, ruta: string): GuiaPlus | null {
  if (!g || g.saltado) return null;
  const h: Herramienta = HERRAMIENTAS[g.herramienta];
  return h.pasos && (ruta.replace(/\/+$/, "") || "/") === h.ruta ? g : null;
}
