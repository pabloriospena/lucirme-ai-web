// Sugerencias de qué seguir, por reglas y sin IA (Plan con IA, cortes 3 y 4, 19 dic 2026).
// Fuente: Notion, Definición · Arranque, plan armado con IA y sugerencias con progreso, secciones 3.5, 6.2 a 6.5, y la
// tarea Product · Web v2 · Plan con IA, corte 3 y Teams T3. Parámetros de Pablo en src/data/parametros.ts (P2, P6 a P10).
//
// Reglas:
// 1. Solo piezas publicadas del catálogo (src/data/catalogo.ts, P9). Nada de comunidad (P10). No se inventa contenido.
// 2. Se sugiere al terminar un paso o un camino (personas), al terminar una tarea o un proyecto (Teams), y algo corto tras
//    7 días sin avanzar (P7). Pablo puede empujar una a mano a un equipo (origen pablo).
// 3. Como mucho 3 a la vista, 1 Recomendada y 1 de pago entre las 3 (P6, P8). Una descartada no vuelve en 30 días. Nunca
//    algo ya hecho, comprado o en borrador (P8).
// 4. El progreso no se marca a mano: se calcula al leer con lo que ya se mide (pasos aplicados, tareas listas, compras).
//    Las excepciones son La usé en guías y recursos, y la etapa de un conector, que en Teams no se mide en otra parte.
// 5. Si la pieza deja de estar publicada, la sugerencia pasa a Vencida y desaparece sin aviso. Una sugerida que nadie
//    toca en 30 días también vence (6.4).
// 6. Aislamiento: toda consulta lleva espacio y dueño. En personas el dueño es la cuenta; en Teams, el equipo, y solo el
//    Administrador la ve y la usa en este corte. Lo de uno no se ve ni se toca desde otro.
// Recibe la conexión como parámetro para poder probarse con una base local.
import { CATALOGO, publicadas, type AccesoPieza, type Pieza } from "../data/catalogo.ts";
import { pasosGratis, urlCamino } from "../data/caminos.ts";
import { nuevosComoCaminos, todosLosCaminos } from "../data/caminos-45.ts";
import { PARAMETROS, type Parametros } from "../data/parametros.ts";
import { CAMINOS_POR_TEMA, caminosDespues, TEMAS_RUTA } from "../data/ruta-personas.ts";
import { TEMAS, type Tema } from "../data/temas.ts";

type Db = (partes: TemplateStringsArray, ...valores: any[]) => Promise<any[]>;

export type EspacioSugerencia = "personas" | "empresas";
export type EstadoSugerencia = "sugerida" | "agregada" | "en-curso" | "hecha" | "descartada" | "vencida";
export type Motivo = "ya-lo-hice" | "no-me-sirve" | "mas-adelante";
export const MOTIVOS: { clave: Motivo; texto: string }[] = [
  { clave: "ya-lo-hice", texto: "Ya lo hice" },
  { clave: "no-me-sirve", texto: "No me sirve" },
  { clave: "mas-adelante", texto: "Más adelante" },
];
export const ACTIVAS: EstadoSugerencia[] = ["sugerida", "agregada", "en-curso"];
const DIA = 86_400_000;
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Una fila de la tabla sugerencias (db/029). */
export interface FilaSugerencia {
  id: string;
  pieza_id: string;
  por: string;
  origen: "reglas" | "ia" | "pablo";
  recomendada: boolean;
  estado: EstadoSugerencia;
  motivo?: Motivo | null;
  etapa: number;
  creada_at: string | Date;
  agregada_at?: string | Date | null;
  abierta_at?: string | Date | null;
  usada_at?: string | Date | null;
  hecha_at?: string | Date | null;
  descartada_at?: string | Date | null;
}

/** Lo que ya se mide de cada dueño, para calcular el avance. */
export interface Medido {
  /** Personas: estado de cada contenido en la tabla progreso (leida, aplicada...). */
  progreso: Record<string, string>;
  /** Personas: lo comprado o canjeado (derechos vigentes). */
  compras: string[];
  /** Teams: tareas listas y totales de cada proyecto guiado iniciado, por plantilla. */
  proyectos: Record<string, { listas: number; total: number }>;
  /** Teams: tareas que tiene cada plantilla publicada, para mostrar 0 de N antes de iniciarla. */
  tareasPlantilla: Record<string, number>;
}
export const SIN_MEDIDO: Medido = { progreso: {}, compras: [], proyectos: {}, tareasPlantilla: {} };

export const slugDe = (piezaId: string) => piezaId.slice(piezaId.indexOf(":") + 1);
const fecha = (v: unknown) => (v ? new Date(v as string) : undefined);

// ---------------------------------------------------------------------------------------------
// Caminos nuevos como piezas de personas (24 dic 2026). Van aquí y no en el catálogo para no cambiar el plan de Teams.
// ---------------------------------------------------------------------------------------------

// El tema de la web que le corresponde a un camino por el tema de la ruta en que está. Los tres temas propios de la ruta
// no son temas de la web.
const temasDeCamino = (slug: string): Tema[] =>
  TEMAS_RUTA.filter((t) => (TEMAS as readonly string[]).includes(t.tema) && CAMINOS_POR_TEMA[t.clave]?.includes(slug)).map((t) => t.tema as Tema);

export const catalogoPersonas = (): Pieza[] => [
  ...CATALOGO,
  ...nuevosComoCaminos().flatMap((c) => {
    const base = { temas: temasDeCamino(c.slug), areas: [], ias: [], espacios: ["personas" as const], requiere: [], sigue: [], estado: "publicada" as const, fuente: "caminos-nuevos.ts" };
    const pasos = c.pasos.map((p): Pieza => ({ ...base, id: `paso:${p.slug}`, tipo: "paso", titulo: p.titulo, resumen: p.descripcion, url: p.url, camino: c.slug, acceso: p.soloPremium ? "premium" : "gratis" }));
    return [{ ...base, id: `camino:${c.slug}`, tipo: "camino" as const, titulo: c.titulo, resumen: c.enfoque, url: urlCamino(c), acceso: "gratis" as const, incluye: pasos.map((p) => p.id) }, ...pasos];
  }),
];

// ---------------------------------------------------------------------------------------------
// Progreso (sección 3.5): tramos de cada tipo de pieza, calculados al leer
// ---------------------------------------------------------------------------------------------

export interface Avance {
  hecho: number;
  total: number;
  /** Nombre de cada tramo, en orden. */
  tramos: string[];
  /** Lo que falta para el siguiente tramo, con su botón. */
  siguiente?: { texto: string; accion: "abrir" | "usada" | "etapa" | "agregar" };
}

const USABLES = new Set(["guia", "recurso", "herramienta", "prompt", "articulo", "sesion", "grabacion"]);
export const ETAPAS_CONECTOR = ["Por evaluar", "En configuración", "Activo"];
const aplicada = (m: Medido, slug: string) => m.progreso[slug] === "aplicada";
const abierta = (m: Medido, slug: string) => Boolean(m.progreso[slug]) && m.progreso[slug] !== "desbloqueada";

export const avanceDe = (pieza: Pieza, f: Pick<FilaSugerencia, "abierta_at" | "usada_at" | "etapa">, m: Medido): Avance => {
  const slug = slugDe(pieza.id);
  if (pieza.tipo === "paso") {
    const h = aplicada(m, slug) ? 1 : 0;
    return { hecho: h, total: 1, tramos: ["Aplicar el paso"], siguiente: h ? undefined : { texto: "Abrir el paso", accion: "abrir" } };
  }
  if (pieza.tipo === "camino") {
    const c = todosLosCaminos().find((x) => x.slug === slug);
    const pasos = c ? pasosGratis(c).filter((p) => !p.proximamente) : [];
    const hecho = pasos.filter((p) => aplicada(m, p.slug)).length;
    return { hecho, total: Math.max(pasos.length, 1), tramos: pasos.map((p) => p.titulo), siguiente: hecho < pasos.length ? { texto: "Seguir el camino", accion: "abrir" } : undefined };
  }
  if (pieza.tipo === "producto") {
    // Con candado, abierto (comprado o canjeado) y luego sus pasos hechos.
    const incluye = (pieza.incluye ?? []).map(slugDe);
    const comprado = m.compras.includes(slug);
    const hecho = (comprado ? 1 : 0) + (comprado ? incluye.filter((s) => aplicada(m, s)).length : 0);
    const total = 1 + incluye.length;
    return {
      hecho, total, tramos: ["Abrirlo", ...incluye.map((s) => CATALOGO.find((p) => p.id === `paso:${s}`)?.titulo ?? s)],
      siguiente: !comprado ? { texto: "Ver cómo abrirlo", accion: "abrir" } : hecho < total ? { texto: "Seguir", accion: "abrir" } : undefined,
    };
  }
  if (pieza.tipo === "proyecto-guiado") {
    const p = m.proyectos[slug];
    const total = p?.total || m.tareasPlantilla[slug] || 1;
    const hecho = p ? Math.min(p.listas, total) : 0;
    return { hecho, total, tramos: Array.from({ length: total }, (_, i) => `Tarea ${i + 1}`), siguiente: hecho < total ? { texto: p ? "Seguir el proyecto" : "Iniciar el proyecto", accion: p ? "abrir" : "agregar" } : undefined };
  }
  if (pieza.tipo === "conector") {
    const etapa = Math.min(Math.max(f.etapa ?? 0, 0), 2);
    return { hecho: etapa, total: 2, tramos: ETAPAS_CONECTOR.slice(1), siguiente: etapa < 2 ? { texto: etapa === 0 ? "Lo estamos configurando" : "Ya está activo", accion: "etapa" } : undefined };
  }
  // Guía, recurso, herramienta, prompt, artículo o sesión: abierta y luego La usé (2 tramos).
  const ab = Boolean(f.abierta_at) || abierta(m, slug);
  const usada = Boolean(f.usada_at) || aplicada(m, slug);
  const hecho = (ab || usada ? 1 : 0) + (usada ? 1 : 0);
  return { hecho, total: 2, tramos: ["Abrirla", "Usarla"], siguiente: !ab ? { texto: "Abrir", accion: "abrir" } : !usada ? { texto: "La usé", accion: "usada" } : undefined };
};

/** Si la pieza ya está hecha o comprada, no se vuelve a sugerir (P8). */
export const yaHecha = (pieza: Pieza, m: Medido) => {
  const slug = slugDe(pieza.id);
  if (pieza.tipo === "producto") return m.compras.includes(slug);
  if (pieza.tipo === "proyecto-guiado") return Boolean(m.proyectos[slug]);
  if (pieza.tipo === "conector") return false;
  return aplicada(m, slug) || m.compras.includes(slug);
};

// ---------------------------------------------------------------------------------------------
// Estados (sección 6.4): lo que cambia solo al leer
// ---------------------------------------------------------------------------------------------

/** Estado que corresponde a una sugerencia activa según su pieza, su avance y su edad. undefined si sigue igual. */
export const siguienteEstado = (f: FilaSugerencia, pieza: Pieza | undefined, av: Avance | undefined, ahora: Date, p: Parametros = PARAMETROS): EstadoSugerencia | undefined => {
  if (!ACTIVAS.includes(f.estado)) return undefined;
  if (!pieza || pieza.estado !== "publicada") return "vencida";
  if (av && av.hecho >= av.total) return "hecha";
  if (f.estado === "sugerida" && ahora.getTime() - (fecha(f.creada_at)?.getTime() ?? ahora.getTime()) > p.personas.diasSinVolverDescartada * DIA) return "vencida";
  if (f.estado === "agregada" && av && av.hecho > 0) return "en-curso";
  return undefined;
};

// ---------------------------------------------------------------------------------------------
// Reglas: qué se sugiere (sección 3.5 y la tarea de Notion, parte A.2)
// ---------------------------------------------------------------------------------------------

export interface Candidata { pieza: Pieza; por: string }
const esPagoAcceso = (a: AccesoPieza) => a === "pago" || a === "premium";
const DE_LECTURA = new Set(["guia", "recurso", "herramienta", "prompt", "articulo"]);

// En el mismo orden del catálogo: gratis antes que pago (P2), primero lo de su IA o lo que sirve con cualquiera, luego lo inicial.
const ordenar = (l: Pieza[], ia?: string) => [...l].sort((a, b) =>
  Number(esPagoAcceso(a.acceso)) - Number(esPagoAcceso(b.acceso))
  || Number(Boolean(ia) && a.ias.length > 0 && !a.ias.includes(ia as any)) - Number(Boolean(ia) && b.ias.length > 0 && !b.ias.includes(ia as any))
  || Number(a.nivel !== "inicial") - Number(b.nivel !== "inicial"));

export interface DatosPersona {
  /** Claves de temas de la ruta (presentar, prompts...). */
  temas: string[];
  ia?: string;
  /** Pasos aplicados con su fecha, del más nuevo al más viejo. */
  aplicados: { slug: string; at: Date }[];
  /** Última vez que avanzó en algo. */
  ultimoAvance?: Date;
  ahora: Date;
}

/** Personas: candidatas por reglas, en orden de preferencia. Sin pasos aplicados no hay ninguna (S4 muestra el vacío). */
export const candidatasPersona = (d: DatosPersona, cat: Pieza[] = publicadas(), p: Parametros = PARAMETROS): Candidata[] => {
  const pp = p.personas;
  const ultimo = d.aplicados[0];
  if (!ultimo) return [];
  // Lo que ya es un paso de algún camino sale solo en la ruta: aquí se sugiere lo que sigue fuera de ella.
  const enCaminos = new Set(cat.filter((x) => x.tipo === "camino").flatMap((x) => x.incluye ?? []));
  // Un paso puede ser también una guía o una herramienta (una pieza por dirección): se busca por su slug.
  const pasoPieza = cat.find((x) => enCaminos.has(x.id) && slugDe(x.id) === ultimo.slug);
  const caminoPieza = pasoPieza?.camino ? cat.find((x) => x.id === `camino:${pasoPieza.camino}`) : undefined;
  const temasRuta = d.temas.map((t) => TEMAS_RUTA.find((x) => x.clave === t)?.tema).filter((t): t is Tema => Boolean(t));
  const temas = new Set<Tema>([...temasRuta, ...(pasoPieza?.temas ?? []), ...(caminoPieza?.temas ?? [])]);
  const ia = d.ia && d.ia !== "ninguna" ? d.ia : undefined;
  const meta = TEMAS_RUTA.find((x) => x.clave === d.temas[0])?.meta;
  const out: Candidata[] = [];
  const dePersonas = cat.filter((x) => x.espacios.includes("personas") && !enCaminos.has(x.id));
  const deSuRuta = (x: Pieza) => (x.temas.some((t) => temasRuta.includes(t)) ? 0 : 1);

  // 1. Al terminar un paso: una guía o recurso del mismo tema y su IA, fuera de la ruta (P7). Primero los temas que eligió.
  if (pp.sugerirAlTerminarPaso && pasoPieza) {
    const delTema = ordenar(dePersonas.filter((x) => DE_LECTURA.has(x.tipo) && x.acceso === "gratis" && x.temas.some((t) => temas.has(t))), ia)
      .sort((a, b) => deSuRuta(a) - deSuRuta(b));
    for (const x of delTema) {
      const conIa = ia && x.ias.includes(ia as any) ? ` Sirve con ${nombreIa(ia)}.` : "";
      out.push({ pieza: x, por: `Porque terminaste ${pasoPieza.titulo}${meta && deSuRuta(x) === 0 ? ` y quieres ${meta}` : ""}.${conIa}` });
    }
  }
  // 2. Al terminar la parte gratis de un camino: su producto de pago, con candado (P6, P7).
  if (pp.sugerirAlTerminarCamino) {
    for (const c of todosLosCaminos()) {
      const gratis = pasosGratis(c).filter((x) => !x.proximamente);
      if (!gratis.length || !gratis.every((x) => d.aplicados.some((a) => a.slug === x.slug))) continue;
      // Si el camino se terminó con el último paso, su producto va primero: es lo que acaba de pasar.
      const recien = gratis.some((x) => x.slug === ultimo.slug);
      const prods = dePersonas.filter((x) => x.tipo === "producto" && x.camino === c.slug)
        .map((prod) => ({ pieza: prod, por: `Porque terminaste la parte gratis de ${c.titulo}. Esto sigue donde quedaste.` }));
      if (recien) out.unshift(...prods);
      else out.push(...prods);
    }
    // Y apenas termina un camino, el que sigue de su tema, gratis y sin empezar.
    const hechos = new Set(d.aplicados.map((a) => a.slug));
    const todos = todosLosCaminos();
    const terminado = todos.find((c) => {
      const gratis = pasosGratis(c).filter((x) => !x.proximamente);
      return gratis.some((x) => x.slug === ultimo.slug) && gratis.every((x) => hechos.has(x.slug));
    });
    if (terminado) {
      const sigue = caminosDespues(terminado.slug, d.temas)
        .map((s) => todos.find((c) => c.slug === s))
        .find((c) => c && !pasosGratis(c).some((x) => hechos.has(x.slug)));
      const pieza = sigue && cat.find((x) => x.id === `camino:${sigue.slug}`);
      if (pieza) out.unshift({ pieza, por: `Porque terminaste la parte gratis de ${terminado.titulo}. Este es el camino que sigue.` });
    }
  }
  // 3. Tras 7 días sin avanzar: lo más corto de su tema (P7).
  const quieto = d.ultimoAvance && d.ahora.getTime() - d.ultimoAvance.getTime() >= pp.diasSinAvanzarParaAlgoCorto * DIA;
  if (quieto) {
    const dias = Math.floor((d.ahora.getTime() - d.ultimoAvance!.getTime()) / DIA);
    const cortos = dePersonas.filter((x) => (x.tipo === "prompt" || x.minutos !== undefined) && x.acceso === "gratis" && x.temas.some((t) => temas.has(t)))
      .sort((a, b) => (a.minutos ?? (a.tipo === "prompt" ? 5 : 60)) - (b.minutos ?? (b.tipo === "prompt" ? 5 : 60)));
    if (cortos[0]) out.unshift({ pieza: cortos[0], por: `Llevas ${dias} días sin avanzar. Esto es corto para retomar.` });
  }
  return out;
};

export interface DatosEquipo {
  /** Título de la última tarea lista del equipo, si hay. */
  ultimaLista?: string;
  /** Plantillas de proyectos guiados ya iniciadas en el equipo. */
  iniciadas: string[];
  /** Conectores del plan aprobado, con su clave. */
  conectoresPlan: string[];
  /** IA principal de la empresa, de la bienvenida. */
  ia?: string;
  ultimoAvance?: Date;
  ahora: Date;
}

/** Teams: candidatas por reglas. Sin ninguna tarea lista todavía, no hay ninguna (S4 muestra el vacío). */
export const candidatasEquipo = (d: DatosEquipo, cat: Pieza[], p: Parametros = PARAMETROS): Candidata[] => {
  if (!d.ultimaLista) return [];
  const out: Candidata[] = [];
  const deEmpresas = cat.filter((x) => x.espacios.includes("empresas") && x.estado === "publicada");
  const tras = `Porque terminaron ${d.ultimaLista}`;
  // 1. El siguiente proyecto guiado de la biblioteca que no hayan iniciado.
  for (const x of deEmpresas.filter((x) => x.tipo === "proyecto-guiado" && !d.iniciadas.includes(slugDe(x.id)))) {
    out.push({ pieza: x, por: `${tras}. Es el siguiente proyecto guiado de la biblioteca.` });
  }
  // 2. Un conector de su plan que siga en Por evaluar (P9: solo del catálogo).
  for (const clave of d.conectoresPlan) {
    const x = deEmpresas.find((y) => y.id === `conector:${clave}`);
    if (x) out.push({ pieza: x, por: `Está en su plan y todavía no lo conectan.` });
  }
  // 3. Un recurso que sirva con su IA, gratis antes que pago (P2).
  const ia = d.ia && d.ia !== "ninguna" ? d.ia : undefined;
  for (const x of ordenar(deEmpresas.filter((y) => DE_LECTURA.has(y.tipo) && y.acceso === "gratis"), ia)) {
    out.push({ pieza: x, por: `${tras}.${ia && x.ias.includes(ia as any) ? ` Sirve con ${nombreIa(ia)}.` : ""}` });
  }
  // 4. Tras 7 días sin avance del equipo: algo corto.
  if (d.ultimoAvance && d.ahora.getTime() - d.ultimoAvance.getTime() >= p.personas.diasSinAvanzarParaAlgoCorto * DIA) {
    const corto = deEmpresas.find((x) => x.tipo === "prompt" && x.acceso === "gratis");
    if (corto) out.unshift({ pieza: corto, por: "El equipo lleva 7 días sin avanzar. Esto es corto para retomar." });
  }
  return out;
};

const nombreIa = (ia: string) => ({ claude: "Claude", gemini: "Gemini", chatgpt: "ChatGPT", copilot: "Copilot" } as Record<string, string>)[ia] ?? ia;

/**
 * Elige las nuevas para completar los lugares a la vista (P8): no repite activas, ni descartadas hace menos de 30 días,
 * ni hechas, ni compradas. Como mucho 1 de pago entre las visibles (P6). Si no hay Recomendada, la primera lo es.
 */
export const elegirNuevas = (
  candidatas: Candidata[], visibles: { pieza: Pieza; recomendada: boolean }[], excluir: Set<string>, m: Medido, p: Parametros = PARAMETROS,
): (Candidata & { recomendada: boolean })[] => {
  const pp = p.personas;
  const libres = pp.sugerenciasVisibles - visibles.length;
  if (libres <= 0) return [];
  let pagos = visibles.filter((v) => esPagoAcceso(v.pieza.acceso)).length;
  let hayRecomendada = visibles.some((v) => v.recomendada);
  const vistos = new Set([...excluir, ...visibles.map((v) => v.pieza.id)]);
  const out: (Candidata & { recomendada: boolean })[] = [];
  for (const c of candidatas) {
    if (out.length >= libres) break;
    if (vistos.has(c.pieza.id) || c.pieza.estado !== "publicada" || yaHecha(c.pieza, m)) continue;
    if (esPagoAcceso(c.pieza.acceso)) {
      if (pagos >= pp.maxPagoEntreVisibles) continue;
      pagos++;
    }
    vistos.add(c.pieza.id);
    // La Recomendada es gratis si hay alguna (P2): una de pago no se recomienda mientras haya otra opción.
    const recomendada = !hayRecomendada && !esPagoAcceso(c.pieza.acceso);
    if (recomendada) hayRecomendada = true;
    out.push({ ...c, recomendada });
  }
  return out;
};

/** Las piezas que no se pueden volver a sugerir todavía: descartadas hace menos de 30 días y ya hechas. */
export const excluidas = (filas: FilaSugerencia[], ahora: Date, p: Parametros = PARAMETROS) => new Set(filas.filter((f) =>
  f.estado === "hecha" || (f.estado === "descartada" && ahora.getTime() - (fecha(f.descartada_at)?.getTime() ?? 0) < p.personas.diasSinVolverDescartada * DIA),
).map((f) => f.pieza_id));

// ---------------------------------------------------------------------------------------------
// Tarjetas para S4, S5 y S6
// ---------------------------------------------------------------------------------------------

export const TEXTO_ACCESO: Record<AccesoPieza, string> = {
  gratis: "Gratis", puntos: "Con Luquitas", pago: "De pago", premium: "Premium", "plan-teams": "Incluido en tu plan", acompanamiento: "Con acompañamiento",
};
export const TEXTO_ESTADO: Record<EstadoSugerencia, string> = {
  sugerida: "Sugerida", agregada: "En tu plan", "en-curso": "En curso", hecha: "Hecha", descartada: "Descartada", vencida: "Vencida",
};

export interface Tarjeta {
  id: string;
  pieza: Pick<Pieza, "id" | "tipo" | "titulo" | "resumen" | "url" | "minutos" | "acceso">;
  por: string;
  origen: FilaSugerencia["origen"];
  recomendada: boolean;
  estado: EstadoSugerencia;
  acceso: string;
  avance: Avance;
}

const aTarjeta = (f: FilaSugerencia, pieza: Pieza, av: Avance): Tarjeta => ({
  id: f.id, pieza: { id: pieza.id, tipo: pieza.tipo, titulo: pieza.titulo, resumen: pieza.resumen, url: pieza.url, minutos: pieza.minutos, acceso: pieza.acceso },
  por: f.por, origen: f.origen, recomendada: f.recomendada, estado: f.estado, acceso: TEXTO_ACCESO[pieza.acceso], avance: av,
});

// A la vista: primero lo que ya está en tu plan, luego lo que empujó Pablo, la Recomendada y el resto en el orden en que
// las reglas las eligieron (se guardan con un milisegundo de diferencia para conservar ese orden).
const pesoVista = (f: FilaSugerencia) => (f.estado === "en-curso" ? 0 : f.estado === "agregada" ? 1 : f.origen === "pablo" ? 2 : f.recomendada ? 3 : 4);
export const ordenVista = (a: FilaSugerencia, b: FilaSugerencia) =>
  pesoVista(a) - pesoVista(b) || (fecha(a.creada_at)?.getTime() ?? 0) - (fecha(b.creada_at)?.getTime() ?? 0);

export interface ParaSeguir {
  /** S4: hasta 3 activas. */
  visibles: Tarjeta[];
  /** S6: agregadas, en curso y hechas. */
  todas: Tarjeta[];
  /** Las que pasaron a Hecha en esta lectura, para el evento sugerencia_hecha. */
  hechasAhora: Tarjeta[];
}

/**
 * Lee y pone al día las sugerencias de un dueño: vence las que hay que vencer, marca las hechas, y completa con nuevas por
 * reglas hasta 3 a la vista. Devuelve las tarjetas. Toda consulta va con espacio y dueño.
 */
export const ponerAlDia = async (
  db: Db, espacio: EspacioSugerencia, duenoId: string, cat: Pieza[], m: Medido, candidatas: () => Candidata[], ahora = new Date(), p: Parametros = PARAMETROS,
): Promise<ParaSeguir> => {
  const leer = async () => (await db`
    select id, pieza_id, por, origen, recomendada, estado, motivo, etapa, creada_at, agregada_at, abierta_at, usada_at, hecha_at, descartada_at
    from sugerencias where espacio = ${espacio} and dueno_id = ${duenoId} order by creada_at`) as FilaSugerencia[];
  let filas = await leer();
  const piezaDe = (id: string) => cat.find((x) => x.id === id);
  const hechasAhora: Tarjeta[] = [];
  for (const f of filas) {
    const pieza = piezaDe(f.pieza_id);
    const av = pieza && avanceDe(pieza, f, m);
    const nuevo = siguienteEstado(f, pieza, av, ahora, p);
    if (!nuevo) continue;
    await db`
      update sugerencias set estado = ${nuevo},
        hecha_at = case when ${nuevo} = 'hecha' then now() else hecha_at end,
        vencida_at = case when ${nuevo} = 'vencida' then now() else vencida_at end
      where id = ${f.id} and espacio = ${espacio} and dueno_id = ${duenoId} and estado = ${f.estado}`;
    f.estado = nuevo;
    if (nuevo === "hecha" && pieza && av) hechasAhora.push(aTarjeta(f, pieza, av));
  }
  const activas = filas.filter((f) => ACTIVAS.includes(f.estado) && piezaDe(f.pieza_id)).sort(ordenVista);
  const visiblesAntes = activas.slice(0, p.personas.sugerenciasVisibles);
  const nuevas = elegirNuevas(
    candidatas(), visiblesAntes.map((f) => ({ pieza: piezaDe(f.pieza_id)!, recomendada: f.recomendada })),
    new Set([...excluidas(filas, ahora, p), ...activas.map((f) => f.pieza_id)]), m, p,
  );
  const base = Date.now();
  for (const [i, n] of nuevas.entries()) {
    await db`
      insert into sugerencias (espacio, dueno_id, pieza_id, por, origen, recomendada, estado, parametros_version, creada_at)
      values (${espacio}, ${duenoId}, ${n.pieza.id}, ${n.por.slice(0, 300)}, 'reglas', ${n.recomendada}, 'sugerida', ${p.version}, ${new Date(base + i)})
      on conflict do nothing`;
  }
  if (nuevas.length) filas = await leer();
  const conPieza = filas.map((f) => ({ f, pieza: piezaDe(f.pieza_id) })).filter((x): x is { f: FilaSugerencia; pieza: Pieza } => Boolean(x.pieza));
  const tarjetas = conPieza.map(({ f, pieza }) => ({ f, t: aTarjeta(f, pieza, avanceDe(pieza, f, m)) }));
  return {
    visibles: tarjetas.filter((x) => ACTIVAS.includes(x.f.estado)).sort((a, b) => ordenVista(a.f, b.f)).slice(0, p.personas.sugerenciasVisibles).map((x) => x.t),
    todas: tarjetas.filter((x) => ["agregada", "en-curso", "hecha"].includes(x.f.estado)).sort((a, b) => ordenVista(a.f, b.f)).map((x) => x.t),
    hechasAhora,
  };
};

// ---------------------------------------------------------------------------------------------
// Personas: Mi cuenta
// ---------------------------------------------------------------------------------------------

/** Lo que se mide de una cuenta, con fechas. Solo lee lo de esa cuenta. */
export const medidoPersona = async (db: Db, usuarioId: string) => {
  const [progreso, derechos, ruta] = await Promise.all([
    db`select contenido_slug, estado, actualizado_at from progreso where usuario_id = ${usuarioId} order by actualizado_at desc`,
    db`select contenido_slug from derechos where usuario_id = ${usuarioId} and (hasta is null or hasta > now())`,
    db`select temas, ia from rutas_personas where usuario_id = ${usuarioId}`.catch(() => []),
  ]);
  const m: Medido = {
    ...SIN_MEDIDO,
    progreso: Object.fromEntries(progreso.map((f) => [f.contenido_slug as string, f.estado as string])),
    compras: derechos.map((d) => d.contenido_slug as string),
  };
  const conAvance = todosLosCaminos();
  const aplicados = progreso.filter((f) => f.estado === "aplicada" && conAvance.some((c) => c.pasos.some((x) => x.slug === f.contenido_slug)))
    .map((f) => ({ slug: f.contenido_slug as string, at: new Date(f.actualizado_at as string) }));
  const ultimoAvance = progreso[0] ? new Date(progreso[0].actualizado_at as string) : undefined;
  return { m, aplicados, ultimoAvance, temas: ((ruta[0]?.temas as string[]) ?? []), ia: (ruta[0]?.ia as string | undefined) ?? undefined };
};

export const usuarioDe = async (db: Db, clerkUserId: string) => {
  const [u] = await db`select id from usuarios where clerk_user_id = ${clerkUserId}`;
  return u?.id as string | undefined;
};

/** S4 y S6 de Mi cuenta. Sin cuenta en la base, no hay sugerencias (y sin IA: P12). */
export const paraSeguirPersona = async (db: Db, usuarioId: string, ahora = new Date()) => {
  const d = await medidoPersona(db, usuarioId);
  const todo = catalogoPersonas();
  const cat = publicadas(todo);
  return ponerAlDia(db, "personas", usuarioId, todo, d.m, () => candidatasPersona({ temas: d.temas, ia: d.ia, aplicados: d.aplicados, ultimoAvance: d.ultimoAvance, ahora }, cat), ahora);
};

// ---------------------------------------------------------------------------------------------
// Teams: inicio de /equipo, para el Administrador
// ---------------------------------------------------------------------------------------------

/** Lo que se mide de un equipo. El equipo ya viene comprobado por quien llama. */
export const medidoEquipo = async (db: Db, equipoId: string, cat: Pieza[]) => {
  const [proyectos, respuestas, plan, onboarding] = await Promise.all([
    db`select plantilla_slug, tareas from equipo_proyectos where equipo_id = ${equipoId}`,
    db`select r.proyecto_id, r.tarea_clave, r.estado, r.entregada_at, r.revisada_at, x.plantilla_slug, x.tareas
       from equipo_respuestas r join equipo_proyectos x on x.id = r.proyecto_id and x.equipo_id = r.equipo_id
       where r.equipo_id = ${equipoId} order by coalesce(r.revisada_at, r.entregada_at) desc`,
    db`select datos, estado from equipo_planes where equipo_id = ${equipoId}`.catch(() => []),
    db`select datos from equipo_onboarding where equipo_id = ${equipoId}`.catch(() => []),
  ]);
  const listas = respuestas.filter((r) => r.estado === "lista");
  const porPlantilla: Medido["proyectos"] = {};
  for (const x of proyectos) {
    const tareas = (x.tareas as { clave: string }[]) ?? [];
    const hechas = new Set(listas.filter((r) => r.plantilla_slug === x.plantilla_slug).map((r) => r.tarea_clave as string));
    porPlantilla[x.plantilla_slug as string] = { listas: tareas.filter((t) => hechas.has(t.clave)).length, total: tareas.length };
  }
  const tareasPlantilla = Object.fromEntries(cat.filter((x) => x.tipo === "proyecto-guiado").map((x) => [slugDe(x.id), Number(/(\d+)/.exec(x.resumen)?.[1] ?? 0) || 0]));
  const ultima = listas[0];
  const titulo = ultima ? ((ultima.tareas as { clave: string; titulo: string }[]) ?? []).find((t) => t.clave === ultima.tarea_clave)?.titulo : undefined;
  const ultimoAvance = respuestas[0] ? new Date((respuestas[0].revisada_at ?? respuestas[0].entregada_at) as string) : undefined;
  const planAprobado = plan[0]?.estado === "aprobado" ? (plan[0].datos as { conectores?: { clave: string }[] }) : undefined;
  return {
    m: { ...SIN_MEDIDO, proyectos: porPlantilla, tareasPlantilla } as Medido,
    datos: {
      ultimaLista: titulo, iniciadas: proyectos.map((x) => x.plantilla_slug as string),
      conectoresPlan: (planAprobado?.conectores ?? []).map((k) => k.clave), ia: (onboarding[0]?.datos as { ia?: string } | undefined)?.ia,
      ultimoAvance,
    },
  };
};

export const paraSeguirEquipo = async (db: Db, equipoId: string, cat: Pieza[], ahora = new Date()) => {
  const d = await medidoEquipo(db, equipoId, cat);
  return ponerAlDia(db, "empresas", equipoId, cat, d.m, () => candidatasEquipo({ ...d.datos, ahora }, cat), ahora);
};

// ---------------------------------------------------------------------------------------------
// Acciones: Agregar a mi plan, Ahora no con motivo, Abrir, La usé, etapa del conector, Quitar
// ---------------------------------------------------------------------------------------------

export type Accion = "agregar" | "descartar" | "abrir" | "usada" | "etapa" | "quitar";
export const ACCIONES: Accion[] = ["agregar", "descartar", "abrir", "usada", "etapa", "quitar"];

/**
 * Cambia una sugerencia del dueño. Devuelve la fila cambiada o undefined si no existe para ese dueño, no está activa o la
 * acción no aplica. Una sugerencia de otro dueño responde igual que una que no existe.
 */
export const actuar = async (
  db: Db, espacio: EspacioSugerencia, duenoId: string, id: unknown, accion: unknown, motivo?: unknown,
): Promise<{ pieza_id: string; estado: EstadoSugerencia; etapa: number } | undefined> => {
  if (typeof id !== "string" || !ID.test(id) || !ACCIONES.includes(accion as Accion)) return undefined;
  const donde = (filas: any[]) => filas[0] as { pieza_id: string; estado: EstadoSugerencia; etapa: number } | undefined;
  if (accion === "agregar") return donde(await db`
    update sugerencias set estado = 'agregada', agregada_at = now()
    where id = ${id} and espacio = ${espacio} and dueno_id = ${duenoId} and estado = 'sugerida' returning pieza_id, estado, etapa`);
  if (accion === "descartar") {
    const mot = MOTIVOS.find((x) => x.clave === motivo)?.clave;
    if (!mot) return undefined;
    return donde(await db`
      update sugerencias set estado = 'descartada', motivo = ${mot}, descartada_at = now(), recomendada = false
      where id = ${id} and espacio = ${espacio} and dueno_id = ${duenoId} and estado = 'sugerida' returning pieza_id, estado, etapa`);
  }
  if (accion === "quitar") return donde(await db`
    update sugerencias set estado = 'descartada', motivo = 'mas-adelante', descartada_at = now(), recomendada = false
    where id = ${id} and espacio = ${espacio} and dueno_id = ${duenoId} and estado in ('agregada', 'en-curso') returning pieza_id, estado, etapa`);
  if (accion === "abrir") return donde(await db`
    update sugerencias set abierta_at = coalesce(abierta_at, now())
    where id = ${id} and espacio = ${espacio} and dueno_id = ${duenoId} and estado in ('sugerida', 'agregada', 'en-curso', 'hecha') returning pieza_id, estado, etapa`);
  if (accion === "usada") return donde(await db`
    update sugerencias set usada_at = coalesce(usada_at, now()), abierta_at = coalesce(abierta_at, now())
    where id = ${id} and espacio = ${espacio} and dueno_id = ${duenoId} and estado in ('agregada', 'en-curso') returning pieza_id, estado, etapa`);
  // etapa: solo conectores, de Por evaluar a En configuración y a Activo.
  return donde(await db`
    update sugerencias set etapa = least(etapa + 1, 2)
    where id = ${id} and espacio = ${espacio} and dueno_id = ${duenoId} and estado in ('agregada', 'en-curso') and pieza_id like 'conector:%'
    returning pieza_id, estado, etapa`);
};

/** La dirección de la pieza de una sugerencia del dueño, solo si es de la web (empieza con una sola barra). */
export const direccionDe = async (db: Db, espacio: EspacioSugerencia, duenoId: string, id: unknown, cat: Pieza[] = CATALOGO) => {
  if (typeof id !== "string" || !ID.test(id)) return undefined;
  const [f] = await db`select pieza_id from sugerencias where id = ${id} and espacio = ${espacio} and dueno_id = ${duenoId}`;
  const url = f && cat.find((x) => x.id === f.pieza_id)?.url;
  return url && url.startsWith("/") && !url.startsWith("//") ? url : undefined;
};

/** Pablo empuja una sugerencia a mano a un equipo (origen pablo). Solo piezas publicadas del catálogo para empresas. */
export const sugerirAMano = async (db: Db, equipoId: string, piezaId: unknown, por: unknown, cat: Pieza[], p: Parametros = PARAMETROS) => {
  const pieza = cat.find((x) => x.id === piezaId && x.estado === "publicada" && x.espacios.includes("empresas"));
  const texto = typeof por === "string" ? por.replace(/\s+/g, " ").trim().slice(0, 300) : "";
  if (!pieza || !texto || !ID.test(equipoId)) return false;
  const f = await db`
    insert into sugerencias (espacio, dueno_id, pieza_id, por, origen, recomendada, estado, parametros_version)
    values ('empresas', ${equipoId}, ${pieza.id}, ${texto}, 'pablo', false, 'sugerida', ${p.version})
    on conflict do nothing returning id`;
  return f.length > 0;
};

// ---------------------------------------------------------------------------------------------
// Muestra para revisar el diseño sin cuenta (Mi cuenta ?muestra= y el equipo de ejemplo)
// ---------------------------------------------------------------------------------------------

const tarjetaMuestra = (id: string, piezaId: string, por: string, estado: EstadoSugerencia, recomendada: boolean, f: Partial<FilaSugerencia>, m: Medido = SIN_MEDIDO): Tarjeta | undefined => {
  const pieza = CATALOGO.find((x) => x.id === piezaId) ?? publicadas().find((x) => x.tipo === piezaId);
  if (!pieza) return undefined;
  const fila = { id, pieza_id: pieza.id, por, origen: "reglas" as const, recomendada, estado, etapa: 0, creada_at: new Date(), ...f };
  return aTarjeta(fila, pieza, avanceDe(pieza, fila, m));
};

/** Tres tarjetas de ejemplo: una Recomendada sin tocar, una agregada y abierta, y una de pago con candado. */
export const muestraPersona = (vacia = false): ParaSeguir => {
  if (vacia) return { visibles: [], todas: [], hechasAhora: [] };
  const gratis = publicadas().filter((x) => x.espacios.includes("personas") && DE_LECTURA.has(x.tipo) && x.acceso === "gratis");
  const pago = publicadas().find((x) => x.tipo === "producto" && x.espacios.includes("personas"));
  const visibles = [
    gratis[0] && tarjetaMuestra("muestra-1", gratis[0].id, "Porque terminaste el Paso 3 de Presentaciones y quieres presentar y comunicar mejor.", "sugerida", true, {}),
    gratis[1] && tarjetaMuestra("muestra-2", gratis[1].id, "Porque terminaste el Paso 3 de Presentaciones y le das 1 hora a la semana.", "en-curso", false, { abierta_at: new Date() }),
    pago && tarjetaMuestra("muestra-3", pago.id, "Porque terminaste la parte gratis del camino. Esto sigue donde quedaste.", "sugerida", false, {}),
  ].filter((x): x is Tarjeta => Boolean(x));
  const hecha = gratis[2] && tarjetaMuestra("muestra-4", gratis[2].id, "Porque terminaste tu primer paso.", "hecha", false, { abierta_at: new Date(), usada_at: new Date() });
  return { visibles, todas: [...visibles.filter((t) => t.estado !== "sugerida"), ...(hecha ? [hecha] : [])], hechasAhora: [] };
};

export const muestraEquipo = (): ParaSeguir => {
  const conector = publicadas().find((x) => x.tipo === "conector");
  const recurso = publicadas().find((x) => x.espacios.includes("empresas") && x.tipo === "prompt");
  const guia = publicadas().find((x) => x.espacios.includes("empresas") && x.tipo === "guia");
  const visibles = [
    recurso && tarjetaMuestra("muestra-e1", recurso.id, "Porque terminaron Escribir el contexto. Sirve con Claude.", "sugerida", true, {}),
    conector && tarjetaMuestra("muestra-e2", conector.id, "Está en su plan y todavía no lo conectan.", "en-curso", false, { etapa: 1 }),
    guia && tarjetaMuestra("muestra-e3", guia.id, "Porque terminaron Elegir un trabajo y la herramienta.", "agregada", false, {}),
  ].filter((x): x is Tarjeta => Boolean(x));
  return { visibles, todas: visibles.filter((t) => t.estado !== "sugerida"), hechasAhora: [] };
};
