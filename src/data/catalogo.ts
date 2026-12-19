// Catálogo único de contenido (Plan con IA, corte 1, 19 dic 2026).
// Fuente: Notion, Definición · Arranque, plan armado con IA y sugerencias con progreso, secciones 5, 6.1 y 6.2.
// Reúne sin copiar todas las piezas publicadas de la web: caminos y sus pasos, recursos, guías de caminos, artículos de la
// biblioteca, prompts, productos de pago y conectores. Desde la base suma los proyectos guiados publicados y las sesiones
// publicadas (catalogoCompleto). Cada pieza sale de su archivo de origen: si cambia allá, cambia aquí.
//
// Reglas del catálogo:
// 1. Una pieza por dirección. Si dos archivos describen la misma página (el recurso ruta-claude y el camino Claude, o un
//    paso que también es un recurso), queda una sola pieza y la segunda fuente solo completa lo que faltaba.
// 2. Lo que no se sabe se deja vacío. No se inventan temas, IAs, niveles ni minutos.
// 3. Solo las piezas con estado publicada se usan para armar planes y sugerencias. Un paso Próximamente queda en borrador.
// 4. Las guías y sesiones de cada equipo o proyecto (equipo_sesiones, portal_sesiones) no entran: llevan datos del cliente.
//
// Dos cosas que no están en la lista cerrada de la sección 6.2 y se explican aquí:
// - El tipo prompt, para los prompts sueltos de /recursos/prompts, que la definición cuenta aparte.
// - nivel sale de la dificultad de recursos.ts, que tiene dos valores: Para empezar es inicial y Para avanzar es avanzado.
import { urlCamino, type Camino, type PasoCamino } from "./caminos.ts";
import { CAMINOS_VISIBLES } from "./caminos-con-ejemplos.ts";
import { RECURSOS, type Recurso } from "./recursos.ts";
import { GUIAS_CAMINO } from "./guias-camino.ts";
import { ARTICULOS, TEMAS as TEMAS_BIBLIOTECA } from "./biblioteca.js";
import { PROMPTS } from "./prompts.ts";
import { PRECIOS } from "./precios.ts";
import { SLUG_KIT_EVIDENCIA, SLUG_PASOS_5_A_7_CLAUDE } from "./oferta-caminos.ts";
import { LANDING_KIT_URL } from "./ruta-evidencia.ts";
import { GUIA_PROMPT } from "./ruta-claude.ts";
import { AREAS, CONECTORES, type Area } from "./empresas-teams.ts";
import { TEMAS, type Tema } from "./temas.ts";

export const TIPOS_PIEZA = [
  "camino", "paso", "guia", "recurso", "herramienta", "articulo", "prompt", "sesion", "grabacion",
  "proyecto-guiado", "conector", "revision", "producto",
] as const;
export type TipoPieza = (typeof TIPOS_PIEZA)[number];

export const ACCESOS = ["gratis", "puntos", "pago", "premium", "plan-teams", "acompanamiento"] as const;
export type AccesoPieza = (typeof ACCESOS)[number];

export const ESPACIOS = ["personas", "empresas", "proyectos"] as const;
export type Espacio = (typeof ESPACIOS)[number];

export const IAS_PIEZA = ["claude", "gemini", "chatgpt", "copilot"] as const;
export type IaPieza = (typeof IAS_PIEZA)[number];

export type Nivel = "inicial" | "intermedio" | "avanzado";

export interface Pieza {
  /** Tipo y slug, por ejemplo camino:claude o herramienta:cv-con-ia. */
  id: string;
  tipo: TipoPieza;
  titulo: string;
  resumen: string;
  url: string;
  temas: Tema[];
  areas: Area[];
  ias: IaPieza[];
  nivel?: Nivel;
  minutos?: number;
  acceso: AccesoPieza;
  espacios: Espacio[];
  /** Ids de piezas que van antes. En un camino con bloqueo, el paso anterior. */
  requiere: string[];
  /** Ids de piezas que siguen. En un camino, el paso siguiente. */
  sigue: string[];
  estado: "publicada" | "borrador";
  /** Archivo o tabla de donde sale. Si la completó una segunda fuente, van las dos. */
  fuente: string;
  /** Camino al que pertenece un paso, por slug. */
  camino?: string;
  /** En un camino o en un producto que agrupa pasos, los ids de lo que incluye, en orden. */
  incluye?: string[];
}

// Espacios según la columna Sirve para de la sección 5.
const SOLO_PERSONAS: Espacio[] = ["personas"];
const PERSONAS_Y_EMPRESAS: Espacio[] = ["personas", "empresas"];
const LOS_TRES: Espacio[] = ["personas", "empresas", "proyectos"];

const iasDe = (texto?: string): IaPieza[] => {
  const t = (texto ?? "").toLowerCase();
  return IAS_PIEZA.filter((ia) => t.includes(ia));
};

const nivelDe = (r: Recurso): Nivel | undefined =>
  r.dificultad === "Para empezar" ? "inicial" : r.dificultad === "Para avanzar" ? "avanzado" : undefined;

const temasDe = (r: Recurso): Tema[] => [r.tema, ...(r.temasSecundarios ?? [])];

const tipoDeRecurso = (r: Recurso): TipoPieza => {
  if (r.acceso === "de-pago") return "producto";
  if (r.formato === "Camino") return "camino";
  if (r.formato === "Herramienta") return "herramienta";
  if (r.formato === "Guía") return "guia";
  if (r.formato === "Clase") return "sesion";
  return "recurso";
};

const accesoDeRecurso = (r: Pick<Recurso, "acceso">): AccesoPieza =>
  r.acceso === "de-pago" || r.acceso === "o-con-invitaciones" ? "pago" : "gratis";

const accesoDePaso = (p: PasoCamino): AccesoPieza =>
  p.acceso === "de-pago" || p.acceso === "o-con-invitaciones" ? "pago" : "gratis";

const sinRepetir = <T>(l: T[]) => [...new Set(l)];

// Construye el catálogo. Una pieza por dirección: la segunda fuente de la misma dirección solo completa lo vacío.
const construir = (): Pieza[] => {
  const porUrl = new Map<string, Pieza>();
  const lista: Pieza[] = [];

  const sumar = (p: Pieza): Pieza => {
    const ya = porUrl.get(p.url);
    if (!ya) {
      porUrl.set(p.url, p);
      lista.push(p);
      return p;
    }
    ya.resumen ||= p.resumen;
    ya.temas = sinRepetir([...ya.temas, ...p.temas]);
    ya.areas = sinRepetir([...ya.areas, ...p.areas]);
    ya.ias = sinRepetir([...ya.ias, ...p.ias]);
    ya.nivel ??= p.nivel;
    ya.minutos ??= p.minutos;
    // Un producto de pago es solo de personas aunque también sea el último paso de un camino (R4).
    if (ya.tipo !== "producto") ya.espacios = sinRepetir([...ya.espacios, ...p.espacios]);
    ya.camino ??= p.camino;
    if (!ya.fuente.split(" y ").includes(p.fuente)) ya.fuente = `${ya.fuente} y ${p.fuente}`;
    return ya;
  };

  // 1. Caminos (caminos.ts y caminos-con-ejemplos.ts, que leen ruta-claude, ruta-evidencia, ruta-product y web-camino).
  const caminos = CAMINOS_VISIBLES.map((c) => sumar({
    id: `camino:${c.slug}`, tipo: "camino", titulo: c.titulo, resumen: c.enfoque, url: urlCamino(c),
    temas: [], areas: [], ias: c.slug === "claude" ? ["claude"] : [], acceso: "gratis", espacios: SOLO_PERSONAS,
    requiere: [], sigue: [], estado: "publicada", fuente: "caminos.ts", incluye: [],
  }));

  // 2. Productos que agrupan pasos de un camino, con su página propia (oferta-caminos.ts y precios.ts).
  const PAQUETES: Record<string, { slug: string; titulo: string; url: string }> = {
    claude: { slug: SLUG_PASOS_5_A_7_CLAUDE, titulo: "Pasos 5 a 7 del camino Claude", url: "/ruta-claude/kit" },
    evidencia: { slug: SLUG_KIT_EVIDENCIA, titulo: "Kit de Evidencia", url: LANDING_KIT_URL },
  };
  for (const [camino, k] of Object.entries(PAQUETES)) {
    if (!PRECIOS[k.slug]) continue;
    sumar({
      id: `producto:${k.slug}`, tipo: "producto", titulo: k.titulo, resumen: "", url: k.url, temas: [], areas: [],
      ias: camino === "claude" ? ["claude"] : [], acceso: "pago", espacios: SOLO_PERSONAS, requiere: [], sigue: [],
      estado: "publicada", fuente: "oferta-caminos.ts", camino, incluye: [],
    });
  }

  // 3. Recursos de la web (recursos.ts). Los de pago son productos.
  for (const r of RECURSOS) {
    const tipo = tipoDeRecurso(r);
    sumar({
      id: `${tipo}:${r.slug}`, tipo, titulo: r.titulo, resumen: r.descripcion, url: r.url, temas: temasDe(r), areas: [],
      ias: iasDe(r.herramienta), nivel: nivelDe(r), acceso: accesoDeRecurso(r),
      espacios: tipo === "producto" || tipo === "camino" ? SOLO_PERSONAS : LOS_TRES,
      requiere: [], sigue: [], estado: "publicada", fuente: "recursos.ts", camino: r.camino,
    });
  }

  // 4. Guías gratis de los caminos (guias-camino.ts) y la guía El prompt es el contexto del camino Claude.
  for (const g of GUIAS_CAMINO) {
    sumar({
      id: `guia:${g.slug}`, tipo: "guia", titulo: g.titulo, resumen: g.descripcion, url: g.url, temas: [], areas: [], ias: [],
      acceso: "gratis", espacios: LOS_TRES, requiere: [], sigue: [], estado: "publicada", fuente: "guias-camino.ts",
    });
  }
  sumar({
    id: `guia:${GUIA_PROMPT.slug}`, tipo: "guia", titulo: GUIA_PROMPT.titulo, resumen: "", url: GUIA_PROMPT.href, temas: [],
    areas: [], ias: ["claude"], acceso: "gratis", espacios: LOS_TRES, requiere: [], sigue: [], estado: "publicada",
    fuente: "ruta-claude.ts", camino: "claude",
  });

  // 5. Pasos de cada camino, en orden. Un paso que ya es recurso no se repite: se le suma su camino y su orden.
  for (const [i, c] of CAMINOS_VISIBLES.entries()) {
    const piezaCamino = caminos[i];
    const paquete = PAQUETES[c.slug];
    const ids = c.pasos.map((p) => {
      const pieza = sumar({
        id: `paso:${p.slug}`, tipo: "paso", titulo: p.titulo, resumen: p.descripcion, url: p.url, temas: [], areas: [],
        ias: c.slug === "claude" ? ["claude"] : [], acceso: accesoDePaso(p), espacios: PERSONAS_Y_EMPRESAS,
        requiere: [], sigue: [], estado: p.proximamente ? "borrador" : "publicada", fuente: "caminos.ts", camino: c.slug,
      });
      // Los pasos de pago de Claude y Evidencia se abren con su producto.
      if (paquete && pieza.tipo === "paso" && pieza.acceso === "pago") {
        const prod = lista.find((x) => x.id === `producto:${paquete.slug}`);
        if (prod) {
          prod.incluye!.push(pieza.id);
          if (!pieza.requiere.includes(prod.id)) pieza.requiere.push(prod.id);
        }
      }
      return pieza.id;
    });
    piezaCamino.incluye = ids;
    if (!c.sinBloqueo) {
      ids.forEach((id, j) => {
        const pieza = lista.find((x) => x.id === id)!;
        if (j > 0 && !pieza.requiere.includes(ids[j - 1])) pieza.requiere.push(ids[j - 1]);
        if (j < ids.length - 1 && !pieza.sigue.includes(ids[j + 1])) pieza.sigue.push(ids[j + 1]);
      });
    }
  }

  // Los temas de un camino son los de sus pasos que los tienen. Los pasos sin tema toman los de su camino.
  for (const c of caminos) {
    const pasos = (c.incluye ?? []).map((id) => lista.find((x) => x.id === id)!);
    c.temas = sinRepetir([...c.temas, ...pasos.flatMap((p) => p.temas)]);
    for (const p of pasos) if (!p.temas.length) p.temas = [...c.temas];
  }

  // 6. Artículos publicados de la biblioteca (biblioteca.js).
  for (const a of ARTICULOS) {
    const tema = TEMAS_BIBLIOTECA[a.tema as keyof typeof TEMAS_BIBLIOTECA] as Tema | undefined;
    sumar({
      id: `articulo:${a.slug}`, tipo: "articulo", titulo: a.titulo, resumen: a.descripcion, url: `/biblioteca/${a.slug}`,
      temas: tema ? [tema] : [], areas: [], ias: [], acceso: "gratis", espacios: SOLO_PERSONAS, requiere: [], sigue: [],
      estado: !a.borrador && a.publicado ? "publicada" : "borrador", fuente: "biblioteca.js", camino: a.camino,
    });
  }

  // 7. Prompts sueltos (prompts.ts). Viven en /recursos/prompts, cada uno con su ancla.
  for (const p of PROMPTS) {
    sumar({
      id: `prompt:${p.slug}`, tipo: "prompt", titulo: p.titulo, resumen: p.descripcion, url: `/recursos/prompts#texto-${p.slug}`,
      temas: [p.tema], areas: [], ias: iasDe(p.herramienta), acceso: "gratis", espacios: PERSONAS_Y_EMPRESAS,
      requiere: [], sigue: [], estado: "publicada", fuente: "prompts.ts", camino: p.camino,
    });
  }

  // 8. Conectores de LuciRMe Teams (empresas-teams.ts). Se ven en /empresas y se usan dentro de Teams.
  for (const k of CONECTORES) {
    sumar({
      id: `conector:${k.clave}`, tipo: "conector", titulo: k.nombre, resumen: k.para, url: `/empresas#conector-${k.clave}`,
      temas: [], areas: [...k.areas], ias: [], acceso: "plan-teams", espacios: ["empresas", "proyectos"], requiere: [],
      sigue: [], estado: "publicada", fuente: "empresas-teams.ts",
    });
  }

  return lista;
};

/** Las piezas que viven en archivos de la web, publicadas y en borrador. */
export const CATALOGO: Pieza[] = construir();

export const publicadas = (l: Pieza[] = CATALOGO) => l.filter((p) => p.estado === "publicada");
export const piezaPorId = (id: string, l: Pieza[] = CATALOGO) => l.find((p) => p.id === id);

/** Los caminos que puede llevar una ruta de personas, en el orden del inicio. Solo los que el catálogo tiene publicados. */
export const caminosDelCatalogo = (): Camino[] =>
  CAMINOS_VISIBLES.filter((c) => CATALOGO.some((p) => p.id === `camino:${c.slug}` && p.estado === "publicada"));

/** Los conectores que puede sugerir la IA de Teams (P9), en el orden del catálogo. */
export const conectoresDelCatalogo = () =>
  publicadas().filter((p) => p.tipo === "conector").map((p) => {
    const clave = p.id.slice("conector:".length);
    return CONECTORES.find((k) => k.clave === clave)!;
  });

// ---------------------------------------------------------------------------------------------
// Piezas de la base: proyectos guiados publicados y sesiones publicadas
// ---------------------------------------------------------------------------------------------

type Consulta = (strings: TemplateStringsArray, ...valores: unknown[]) => Promise<any[]>;

export interface FilaPlantilla { slug: string; titulo: string; intro: string; tareas: number }
export interface FilaSesion { slug: string; titulo: string; tema: string | null; tipo: string; duracion_min: number; grabacion: string | null }

export const piezaDePlantilla = (f: FilaPlantilla): Pieza => ({
  id: `proyecto-guiado:${f.slug}`, tipo: "proyecto-guiado", titulo: f.titulo, resumen: f.intro.replace(/\s+/g, " ").trim().slice(0, 300),
  // Un proyecto guiado no tiene página pública: se empieza desde la biblioteca de cada equipo, que se entra por /equipo.
  url: "/equipo", temas: [], areas: [], ias: [], acceso: "plan-teams", espacios: ["empresas"],
  requiere: [], sigue: [], estado: "publicada", fuente: "tabla equipo_plantillas",
});

export const piezaDeSesion = (f: FilaSesion): Pieza => ({
  id: `sesion:${f.slug}`, tipo: "sesion", titulo: f.titulo, resumen: "", url: `/sesiones/${f.slug}`,
  temas: f.tema && (TEMAS as readonly string[]).includes(f.tema) ? [f.tema as Tema] : [], areas: [], ias: [],
  minutos: f.duracion_min, acceso: f.tipo === "premium" ? "premium" : "gratis", espacios: SOLO_PERSONAS, requiere: [],
  sigue: [], estado: "publicada", fuente: "tabla sesiones_personas",
});

/** El catálogo con lo de la base. Solo lee lo publicado. Si la base no responde, lanza y quien llama decide. */
export const catalogoCompleto = async (db: Consulta): Promise<Pieza[]> => {
  const [plantillas, sesiones] = await Promise.all([
    db`select slug, titulo, intro, jsonb_array_length(tareas)::int as tareas from equipo_plantillas where publicada order by slug`,
    db`select slug, titulo, tema, tipo, duracion_min, grabacion from sesiones_personas where publicada order by slug`,
  ]);
  return [...CATALOGO, ...(plantillas as FilaPlantilla[]).map(piezaDePlantilla), ...(sesiones as FilaSesion[]).map(piezaDeSesion)];
};

// ---------------------------------------------------------------------------------------------
// Para la pantalla Cómo se arma tu plan
// ---------------------------------------------------------------------------------------------

export const NOMBRE_TIPO: Record<TipoPieza, string> = {
  camino: "Caminos", paso: "Pasos", guia: "Guías", recurso: "Recursos", herramienta: "Herramientas", articulo: "Artículos",
  prompt: "Prompts", sesion: "Sesiones", grabacion: "Grabaciones", "proyecto-guiado": "Proyectos guiados",
  conector: "Conectores", revision: "Revisiones", producto: "Productos de pago",
};

/** Cuántas piezas publicadas hay de cada tipo, y en cada espacio. Los tipos sin piezas también salen, con cero. */
export const conteoPorTipo = (l: Pieza[]) =>
  TIPOS_PIEZA.map((tipo) => {
    const de = publicadas(l).filter((p) => p.tipo === tipo);
    return { tipo, nombre: NOMBRE_TIPO[tipo], total: de.length, ...Object.fromEntries(ESPACIOS.map((e) => [e, de.filter((p) => p.espacios.includes(e)).length])) } as
      { tipo: TipoPieza; nombre: string; total: number } & Record<Espacio, number>;
  });

export const CAMPOS_OPCIONALES = ["resumen", "temas", "ias", "nivel", "minutos"] as const;
export type CampoOpcional = (typeof CAMPOS_OPCIONALES)[number];

/** Qué le falta a una pieza publicada. Temas solo cuenta en piezas de personas, porque son los temas de la web. */
export const faltantes = (p: Pieza): CampoOpcional[] => CAMPOS_OPCIONALES.filter((c) => {
  if (c === "resumen") return !p.resumen;
  if (c === "temas") return p.espacios.includes("personas") && !p.temas.length;
  if (c === "ias") return !p.ias.length;
  if (c === "nivel") return !p.nivel;
  return p.minutos === undefined;
});

export { AREAS };
