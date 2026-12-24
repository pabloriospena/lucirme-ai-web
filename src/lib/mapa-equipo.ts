// Mapa de IA del equipo, corte 1: bloques en el mapa, sugeridos y solicitados (db/036). Reglas fijas, sin IA.
// Toda lectura y escritura comprueba primero que la persona es miembro activo del equipo. Lo ajeno responde igual que
// lo inexistente. Quién cambia el mapa: el Administrador en todo y el líder de área en su torre. Todos pueden solicitar.
import { AREAS, type Area } from "../data/empresas-teams.ts";
import {
  bloques, DE_TODOS, esTema, IA_BLOQUE, loQueNombra, PLANTILLA_BLOQUE, SIN_BLOQUE, type Bloque, type Tema,
} from "../data/mapa-bloques.ts";
import { accesoEquipo, verProyecto, type Resultado, type Rol } from "./equipos.ts";
import { esAdmin, type Db, type Persona } from "./portal.ts";

export const BASE = "base";
export type Torre = Area | typeof BASE;
export const nombreTorre = (a: Torre) => (a === BASE ? "Todo el equipo" : AREAS.find((x) => x.clave === a)!.nombre);
export const esTorre = (v: unknown): v is Torre => v === BASE || (typeof v === "string" && AREAS.some((x) => x.clave === v));

export const VISIBLES = 3;
export const DIAS_DESCARTADA = 30;
export const MAX_SOLICITUDES = 30;
export const MAX_QUE = 600;
export const CADA = { dia: "Todos los días", semana: "Cada semana", mes: "Cada mes" } as const;
export const ESTADOS_SOLICITUD = { pedido: "Pedido", revision: "En revisión", construccion: "En construcción", listo: "Listo" } as const;
export type EstadoSolicitud = keyof typeof ESTADOS_SOLICITUD;
export const MOTIVOS_AHORA_NO = { "ya-lo-hice": "Ya lo sabemos", "no-me-sirve": "No nos sirve", "mas-adelante": "Más adelante" } as const;
export type MotivoAhoraNo = keyof typeof MOTIVOS_AHORA_NO;
export const NIVELES = ["Aprende", "Practica", "Aplica", "Demuestra"] as const;

export type EstadoBloque = "por-empezar" | "en-curso" | "lleno";
export type Origen = "proyecto" | "plan" | "agregado";

export interface EnMapa {
  bloque: Bloque;
  area: Torre;
  origen: Origen;
  por: string;
  estado: EstadoBloque;
  /** Cuánto se ve lleno, de 0 a 1. */
  avance: number;
  detalle: string;
  /** Cuántos de los 4 niveles lleva. Hoy solo lo trae el equipo de ejemplo: con equipos reales llega con el corte M4. */
  nivel?: number;
}
export interface Sugerido { bloque: Bloque; area: Torre; por: string; recomendado: boolean }
/** Algo que la empresa nombró y todavía no tiene bloque. */
export interface Hueco { area: Torre; titulo: string; tema?: Tema; etiqueta: string }
export interface Solicitud {
  id: string; area: Torre; que: string; cada: keyof typeof CADA | null; tema: Tema | null; estado: EstadoSolicitud; puedoRetirar: boolean;
}

export interface Alcance { rol: Rol; area?: Area; vencido: boolean }
export interface Entrada {
  tareas: Partial<Record<Area, string>>;
  ia?: string;
  iniciativas: { area: Area; titulo: string; tarea: string }[];
  proyectos: { slug: string; titulo: string; listas: number; total: number }[];
  guardados: { bloque: string; area: Torre; estado: "en-mapa" | "descartado"; cambiadoAt: Date }[];
  solicitudes: Solicitud[];
  areasMiembros: Area[];
  alcance: Alcance;
  ahora: Date;
}

export interface Columna { area: Torre; nombre: string; enMapa: EnMapa[]; sugeridos: Sugerido[]; huecos: Hueco[]; solicitudes: Solicitud[] }
export interface Mapa {
  torres: Columna[];
  base: Columna;
  total: number;
  llenos: number;
  /** El bloque que conviene abrir ahora. */
  siguiente?: EnMapa;
}

export const puedeCambiar = (a: Alcance, area: Torre) =>
  !a.vencido && (a.rol === "lider" || (a.rol === "lider-area" && area !== BASE && area === a.area));

const frase = (t: string) => {
  const limpio = t.replace(/\s+/g, " ").trim().slice(0, 220).replace(/[.;,\s]+$/, "");
  return limpio ? `${limpio[0]!.toUpperCase()}${limpio.slice(1)}.` : "";
};

/** Lo que el equipo tiene y lo que le conviene. No lee ni escribe: recibe todo. */
export const armarMapa = (d: Entrada, catalogo: Bloque[] = bloques()): Mapa => {
  const porSlug = new Map(catalogo.map((b) => [b.slug, b]));
  const enMapa = new Map<string, EnMapa>();
  const poner = (slug: string, x: Omit<EnMapa, "bloque" | "estado" | "avance" | "detalle"> & Partial<EnMapa>) => {
    const bloque = porSlug.get(slug);
    if (!bloque || enMapa.has(slug)) return;
    enMapa.set(slug, { estado: "por-empezar", avance: 0, detalle: "Por empezar", ...x, bloque });
  };

  // 1. Proyectos guiados del equipo. Son los únicos con avance medido hoy.
  for (const p of d.proyectos) {
    const slug = PLANTILLA_BLOQUE[p.slug];
    if (!slug) continue;
    const lleno = p.total > 0 && p.listas >= p.total;
    poner(slug, {
      area: BASE, origen: "proyecto", por: frase(`Es parte del proyecto guiado ${p.titulo}`),
      estado: lleno ? "lleno" : p.listas > 0 ? "en-curso" : "por-empezar",
      avance: p.total > 0 ? p.listas / p.total : 0,
      detalle: lleno ? "Bloque lleno" : p.listas > 0 ? `${p.listas} de ${p.total} tareas` : "Por empezar",
    });
  }

  // 2. Las iniciativas del plan aprobado. La que no encuentra camino queda como hueco para solicitar.
  const huecos: Hueco[] = [];
  const hueco = (area: Torre, titulo: string, etiqueta: string, tema?: Tema) => {
    if (huecos.some((h) => (tema ? h.tema === tema : h.titulo === titulo && h.area === area))) return;
    huecos.push({ area, titulo, tema, etiqueta });
  };
  for (const i of d.iniciativas) {
    const nombra = loQueNombra(`${i.titulo}. ${i.tarea}`);
    const primero = nombra.find((x) => x.bloque && porSlug.has(x.bloque));
    if (primero) poner(primero.bloque!, { area: i.area, origen: "plan", por: frase(`Está en su plan. ${i.titulo}`) });
    else {
      const tema = nombra.find((x) => x.tema)?.tema;
      hueco(i.area, tema ? SIN_BLOQUE[tema] : i.titulo, "Todavía sin bloque", tema);
    }
  }

  // 3. Lo que el equipo agregó.
  for (const g of d.guardados) {
    if (g.estado !== "en-mapa") continue;
    poner(g.bloque, { area: g.area, origen: "agregado", por: "Lo agregaron al mapa." });
  }

  // Sugeridos: de lo que la empresa contó, en sus palabras, de su IA principal y de lo que sirve a todos.
  const descartados = new Set(d.guardados
    .filter((g) => g.estado === "descartado" && d.ahora.getTime() - g.cambiadoAt.getTime() < DIAS_DESCARTADA * 86_400_000)
    .map((g) => g.bloque));
  const candidatos: Omit<Sugerido, "recomendado">[] = [];
  const candidato = (slug: string, area: Torre, por: string) => {
    const bloque = porSlug.get(slug);
    if (!bloque || enMapa.has(slug) || descartados.has(slug) || candidatos.some((c) => c.bloque.slug === slug)) return;
    candidatos.push({ bloque, area, por });
  };
  const nombrados = new Map<Tema, Torre>();
  for (const { clave, nombre } of AREAS) {
    const t = d.tareas[clave];
    if (!t) continue;
    for (const x of loQueNombra(t)) {
      if (x.bloque) candidato(x.bloque, clave, `Sale de lo que contaron que les quita tiempo en ${nombre}. ${frase(t)}`);
      else if (x.tema && !nombrados.has(x.tema)) nombrados.set(x.tema, clave);
    }
  }
  const deIa = d.ia ? IA_BLOQUE[d.ia] : undefined;
  if (deIa?.bloque) candidato(deIa.bloque, BASE, "Es la IA principal que contaron que usan.");
  if (deIa?.tema && !nombrados.has(deIa.tema)) nombrados.set(deIa.tema, BASE);
  for (const x of DE_TODOS) candidato(x.bloque, BASE, x.por);
  for (const [tema, area] of nombrados) hueco(area, SIN_BLOQUE[tema], "No lo tenemos aún", tema);

  // Como mucho 3 a la vista entre lo que la persona puede cambiar, primero uno por torre. El primero es el Recomendado.
  const mios = candidatos.filter((c) => puedeCambiar(d.alcance, c.area));
  const elegidos: typeof mios = [];
  for (const c of mios) if (elegidos.length < VISIBLES && !elegidos.some((e) => e.area === c.area)) elegidos.push(c);
  for (const c of mios) if (elegidos.length < VISIBLES && !elegidos.includes(c)) elegidos.push(c);
  const sugeridos = elegidos.map((c, i) => ({ ...c, recomendado: i === 0 }));

  // Un tema ya pedido no vuelve a salir como hueco.
  const pedidos = new Set(d.solicitudes.map((s) => s.tema).filter(Boolean));
  const pendientes = huecos.filter((h) => !(h.tema && pedidos.has(h.tema)) && !d.solicitudes.some((s) => s.que === h.titulo));

  const todas = [...enMapa.values()];
  const conAlgo = new Set<Torre>([
    ...(Object.keys(d.tareas) as Area[]), ...d.areasMiembros,
    ...todas.map((x) => x.area), ...pendientes.map((x) => x.area), ...d.solicitudes.map((x) => x.area),
  ]);
  // El integrante ve sus bloques: la base y la torre de su área. Sin área, ve todas.
  const soloMia = d.alcance.rol !== "lider" && d.alcance.rol !== "lider-area" && d.alcance.area;
  const columna = (area: Torre): Columna => ({
    area, nombre: nombreTorre(area),
    enMapa: todas.filter((x) => x.area === area),
    sugeridos: sugeridos.filter((x) => x.area === area),
    huecos: pendientes.filter((x) => x.area === area),
    solicitudes: d.solicitudes.filter((x) => x.area === area),
  });
  const torres = AREAS.map((a) => a.clave).filter((a) => conAlgo.has(a) && (!soloMia || a === d.alcance.area)).map(columna);
  const base = columna(BASE);

  const visibles = [...base.enMapa, ...torres.flatMap((t) => t.enMapa)];
  const propios = visibles.filter((x) => x.area === BASE || !d.alcance.area || x.area === d.alcance.area);
  return {
    torres, base,
    total: visibles.length,
    llenos: visibles.filter((x) => x.estado === "lleno").length,
    siguiente: propios.find((x) => x.estado === "en-curso") ?? propios.find((x) => x.estado === "por-empezar"),
  };
};

// ---------------------------------------------------------------------------------------------
// Base de datos. Si las tablas de db/036 todavía no están, el mapa se lee igual, sin lo guardado.
// ---------------------------------------------------------------------------------------------

const no = (error: "no-encontrado" | "sin-permiso" | "vencido" | "datos") => ({ ok: false as const, error });
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const leerMapa = async (db: Db, p: Persona, equipoId: string, ahora = new Date()) => {
  const a = await accesoEquipo(db, p, equipoId);
  if (!a) return undefined;
  const [miembros, plan, onboarding, iniciados, guardados, solicitudes] = await Promise.all([
    db`select id, nombre, rol, area from equipo_miembros where equipo_id = ${a.id} and archivado_at is null order by created_at, nombre`
      .catch(() => db`select id, nombre, rol, null as area from equipo_miembros where equipo_id = ${a.id} and archivado_at is null order by created_at, nombre`),
    db`select datos, estado from equipo_planes where equipo_id = ${a.id}`.catch(() => [] as any[]),
    db`select datos from equipo_onboarding where equipo_id = ${a.id}`.catch(() => [] as any[]),
    db`select id, plantilla_slug from equipo_proyectos where equipo_id = ${a.id} order by created_at`,
    db`select bloque, area, estado, cambiado_at from equipo_bloques where equipo_id = ${a.id}`.catch(() => undefined),
    db`select id, miembro_id, area, que, cada, tema, estado from equipo_bloque_solicitudes
       where equipo_id = ${a.id} and retirada_at is null order by creada_at`.catch(() => undefined),
  ]);
  const proyectos = await Promise.all(iniciados.map(async (x) => {
    const v = await verProyecto(db, p, a.id, x.id as string);
    return { slug: x.plantilla_slug as string, titulo: v?.titulo ?? "", listas: v?.progreso.listas ?? 0, total: v?.progreso.total ?? 0 };
  }));
  const yo = miembros.find((m) => m.id === a.miembroId);
  const alcance: Alcance = { rol: a.rol, area: (yo?.area as Area | null) ?? undefined, vencido: a.vencido };
  // Nada del plan llega al equipo hasta que se aprueba.
  const aprobado = plan[0]?.estado === "aprobado" ? (plan[0].datos as { iniciativas?: Entrada["iniciativas"] }) : undefined;
  const contado = (onboarding[0]?.datos ?? {}) as { tareas?: Entrada["tareas"]; ia?: string };
  const entrada: Entrada = {
    tareas: contado.tareas ?? {}, ia: contado.ia,
    iniciativas: aprobado?.iniciativas ?? [],
    proyectos,
    guardados: (guardados ?? []).map((g) => ({
      bloque: g.bloque as string, area: g.area as Torre, estado: g.estado as "en-mapa" | "descartado", cambiadoAt: new Date(g.cambiado_at as string),
    })),
    solicitudes: (solicitudes ?? []).map((s) => ({
      id: s.id as string, area: s.area as Torre, que: s.que as string, cada: s.cada as Solicitud["cada"], tema: s.tema as Tema | null,
      estado: s.estado as EstadoSolicitud, puedoRetirar: !a.vencido && (a.rol === "lider" || s.miembro_id === a.miembroId),
    })),
    areasMiembros: miembros.map((m) => m.area as Area | null).filter((x): x is Area => Boolean(x)),
    alcance, ahora,
  };
  const [empresa] = await db`select estado from equipo_empresas where equipo_id = ${a.id}`.catch(() => [] as any[]);
  return {
    equipo: a,
    alcance,
    /** Si su plan ya abre los laboratorios y los pasos de Premium de estos bloques. */
    incluye: !a.vencido && (!empresa || empresa.estado === "activa"),
    personas: miembros.map((m) => ({ id: m.id as string, nombre: m.nombre as string, area: (m.area as Area | null) ?? undefined })),
    mapa: armarMapa(entrada),
    /** false si las tablas de db/036 no están: se ve el mapa y no se puede cambiar. */
    guarda: guardados !== undefined && solicitudes !== undefined,
  };
};

const columnas = (m: Mapa) => [m.base, ...m.torres];

/** Los caminos que están en el mapa de un equipo, los mira quien los mire. De aquí sale lo que abre su plan. */
export const bloquesDelEquipo = async (db: Db, equipoId: string): Promise<Set<string>> => {
  const [plan, iniciados, guardados] = await Promise.all([
    db`select datos, estado from equipo_planes where equipo_id = ${equipoId}`.catch(() => [] as any[]),
    db`select plantilla_slug from equipo_proyectos where equipo_id = ${equipoId}`,
    db`select bloque, area from equipo_bloques where equipo_id = ${equipoId} and estado = 'en-mapa'`.catch(() => [] as any[]),
  ]);
  const mapa = armarMapa({
    tareas: {},
    iniciativas: plan[0]?.estado === "aprobado" ? ((plan[0].datos as { iniciativas?: Entrada["iniciativas"] }).iniciativas ?? []) : [],
    proyectos: iniciados.map((x) => ({ slug: x.plantilla_slug as string, titulo: "", listas: 0, total: 0 })),
    guardados: guardados.map((g) => ({ bloque: g.bloque as string, area: g.area as Torre, estado: "en-mapa" as const, cambiadoAt: new Date() })),
    solicitudes: [], areasMiembros: [], alcance: { rol: "lider", vencido: false }, ahora: new Date(),
  });
  return new Set(columnas(mapa).flatMap((c) => c.enMapa).map((x) => x.bloque.slug));
};

const guardar = (db: Db, equipoId: string, miembroId: string, bloque: string, area: Torre, estado: "en-mapa" | "descartado", motivo: string | null) => db`
  insert into equipo_bloques (equipo_id, bloque, area, estado, motivo, miembro_id)
  values (${equipoId}, ${bloque}, ${area}, ${estado}, ${motivo}, ${miembroId})
  on conflict (equipo_id, bloque) do update
    set area = excluded.area, estado = excluded.estado, motivo = excluded.motivo, miembro_id = excluded.miembro_id, cambiado_at = now()`;

// Solo se agrega o se descarta algo que la persona tiene sugerido ahora. Así los permisos salen de la misma regla.
const sugeridoDe = async (db: Db, p: Persona, equipoId: string, slug: unknown) => {
  const v = await leerMapa(db, p, equipoId);
  if (!v) return no("no-encontrado");
  if (v.alcance.vencido) return no("vencido");
  const s = columnas(v.mapa).flatMap((c) => c.sugeridos).find((x) => x.bloque.slug === slug);
  return s ? { ok: true as const, v, s } : no("sin-permiso");
};

export const agregarBloque = async (db: Db, p: Persona, equipoId: string, slug: unknown): Promise<Resultado> => {
  const x = await sugeridoDe(db, p, equipoId, slug);
  if (!x.ok) return x;
  await guardar(db, x.v.equipo.id, x.v.equipo.miembroId, x.s.bloque.slug, x.s.area, "en-mapa", null);
  return { ok: true };
};

export const descartarBloque = async (db: Db, p: Persona, equipoId: string, slug: unknown, motivo: unknown): Promise<Resultado> => {
  if (typeof motivo !== "string" || !Object.hasOwn(MOTIVOS_AHORA_NO, motivo)) return no("datos");
  const x = await sugeridoDe(db, p, equipoId, slug);
  if (!x.ok) return x;
  await guardar(db, x.v.equipo.id, x.v.equipo.miembroId, x.s.bloque.slug, x.s.area, "descartado", motivo);
  return { ok: true };
};

// Quitar solo vale para lo que el equipo agregó. Lo del plan y lo de los proyectos guiados se cambia allá.
export const quitarBloque = async (db: Db, p: Persona, equipoId: string, slug: unknown): Promise<Resultado> => {
  const v = await leerMapa(db, p, equipoId);
  if (!v) return no("no-encontrado");
  if (v.alcance.vencido) return no("vencido");
  const x = columnas(v.mapa).flatMap((c) => c.enMapa).find((b) => b.bloque.slug === slug);
  if (!x || x.origen !== "agregado" || !puedeCambiar(v.alcance, x.area)) return no("sin-permiso");
  await db`delete from equipo_bloques where equipo_id = ${v.equipo.id} and bloque = ${x.bloque.slug} and estado = 'en-mapa'`;
  return { ok: true };
};

export const solicitarBloque = async (
  db: Db, p: Persona, equipoId: string, d: { que: unknown; area: unknown; cada?: unknown; tema?: unknown },
): Promise<Resultado> => {
  const a = await accesoEquipo(db, p, equipoId);
  if (!a) return no("no-encontrado");
  if (a.vencido) return no("vencido");
  const que = typeof d.que === "string" ? d.que.replace(/\s+/g, " ").trim().slice(0, MAX_QUE) : "";
  if (que.length < 3 || !esTorre(d.area)) return no("datos");
  const cada = typeof d.cada === "string" && Object.hasOwn(CADA, d.cada) ? d.cada : null;
  const tema = esTema(d.tema) ? d.tema : null;
  // El tope va dentro de la misma instrucción que escribe.
  const f = await db`
    insert into equipo_bloque_solicitudes (equipo_id, miembro_id, area, que, cada, tema)
    select ${a.id}::uuid, ${a.miembroId}::uuid, ${d.area}, ${que}, ${cada}, ${tema}
    where (select count(*) from equipo_bloque_solicitudes where equipo_id = ${a.id}::uuid and retirada_at is null and estado <> 'listo') < ${MAX_SOLICITUDES}::int
    returning id`;
  return f.length ? { ok: true } : no("datos");
};

export const retirarSolicitud = async (db: Db, p: Persona, equipoId: string, id: unknown): Promise<Resultado> => {
  const a = await accesoEquipo(db, p, equipoId);
  if (!a) return no("no-encontrado");
  if (a.vencido) return no("vencido");
  if (typeof id !== "string" || !ID.test(id)) return no("datos");
  const f = await db`
    update equipo_bloque_solicitudes set retirada_at = now()
    where id = ${id} and equipo_id = ${a.id} and retirada_at is null and (${a.rol === "lider"}::boolean or miembro_id = ${a.miembroId}::uuid)
    returning id`;
  return f.length ? { ok: true } : no("sin-permiso");
};

/** Las solicitudes de todos los equipos, para quien administra. Sin correos ni nombres de personas. */
export const solicitudesParaAdmin = async (db: Db, p: Persona) => {
  if (!(await esAdmin(db, p))) return undefined;
  const f = await db`
    select s.id, e.nombre as equipo, s.area, s.que, s.cada, s.estado, to_char(s.creada_at at time zone 'America/Bogota', 'YYYY-MM-DD') as dia
    from equipo_bloque_solicitudes s join equipos e on e.id = s.equipo_id
    where s.retirada_at is null and e.archivado_at is null
    order by (s.estado = 'listo'), s.creada_at`;
  return f.map((x) => ({
    id: x.id as string, equipo: x.equipo as string, area: x.area as Torre, que: x.que as string, cada: x.cada as Solicitud["cada"],
    estado: x.estado as EstadoSolicitud, dia: x.dia as string,
  }));
};

export const cambiarSolicitud = async (db: Db, p: Persona, id: unknown, estado: unknown): Promise<Resultado> => {
  if (!(await esAdmin(db, p))) return no("sin-permiso");
  if (typeof id !== "string" || !ID.test(id) || typeof estado !== "string" || !Object.hasOwn(ESTADOS_SOLICITUD, estado)) return no("datos");
  const f = await db`
    update equipo_bloque_solicitudes set estado = ${estado}, actualizada_at = now() where id = ${id} and retirada_at is null returning id`;
  return f.length ? { ok: true } : no("no-encontrado");
};
