// Tareas con persona y fecha en LuciRMe Teams (cortes T1 y T2, 19 dic 2026).
// T1: una tarea se crea con título, persona y fecha. Lo demás es opcional y va plegado.
// T2: las tareas se ven por Lista, Por persona y Semana. Atrasada no se guarda: sale de la fecha.
// Solo cálculos y textos: no lee la base. Lo usan equipos.ts, equipo-editar.ts y las páginas de /equipo.
import type { Campo, Estado } from "./equipos.ts";

// Cómo se entrega una tarea nueva, con botones. Sin nada marcado es "Solo marcar hecha".
// No hay subida de archivos en Teams todavía: "Un archivo" pide el enlace al archivo (Drive, OneDrive o similar).
export const ENTREGAS = {
  hecha: "Solo marcar hecha",
  texto: "Un texto",
  enlace: "Un enlace",
  archivo: "Un archivo",
  fecha: "Una fecha",
} as const;
export type Entrega = keyof typeof ENTREGAS;
const CAMPOS: Record<Exclude<Entrega, "hecha">, Campo> = {
  texto: { clave: "texto", etiqueta: "Tu respuesta", tipo: "texto" },
  enlace: { clave: "enlace", etiqueta: "Enlace", tipo: "enlace" },
  archivo: { clave: "archivo", etiqueta: "Enlace al archivo (Drive, OneDrive o similar)", tipo: "enlace" },
  fecha: { clave: "fecha", etiqueta: "Fecha", tipo: "fecha" },
};

// Acepta una lista o un solo valor (lo que llega de un formulario). Si se pide algo más, "hecha" sobra.
export const leerEntrega = (v: unknown): Entrega[] => {
  const lista = (Array.isArray(v) ? v : [v]).filter((x): x is Entrega => typeof x === "string" && Object.hasOwn(ENTREGAS, x));
  const pedidos = (Object.keys(CAMPOS) as Exclude<Entrega, "hecha">[]).filter((x) => lista.includes(x));
  return pedidos.length ? pedidos : ["hecha"];
};
export const camposDeEntrega = (entrega: Entrega[]): Campo[] =>
  entrega.filter((x): x is Exclude<Entrega, "hecha"> => x !== "hecha").map((x) => ({ ...CAMPOS[x] }));

// Fechas como texto AAAA-MM-DD, en la hora de Bogotá.
export const hoyBogota = (ahora = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(ahora);
export const sumarDias = (f: string, n: number) => new Date(Date.parse(`${f}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
// La semana va de lunes a domingo.
export const lunesDe = (f: string) => sumarDias(f, -((new Date(`${f}T00:00:00Z`).getUTCDay() + 6) % 7));
export const esFechaValida = (v: unknown): v is string =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`))
  && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v);

// Atajos de fecha para crear rápido: hoy, mañana, el viernes y el lunes siguiente.
// El viernes es el de esta semana, o el de la próxima si hoy es viernes, sábado o domingo.
export const atajosFecha = (hoy: string) => {
  const dow = (new Date(`${hoy}T00:00:00Z`).getUTCDay() + 6) % 7; // 0 lunes ... 6 domingo
  const viernes = dow < 4 ? sumarDias(hoy, 4 - dow) : sumarDias(hoy, 11 - dow);
  const lunes = sumarDias(lunesDe(hoy), 7);
  return [
    { etiqueta: "Hoy", fecha: hoy },
    { etiqueta: "Mañana", fecha: sumarDias(hoy, 1) },
    { etiqueta: "Viernes", fecha: viernes },
    { etiqueta: "Próximo lunes", fecha: lunes },
  ].filter((x, i, todos) => todos.findIndex((y) => y.fecha === x.fecha) === i).sort((a, b) => a.fecha.localeCompare(b.fecha));
};
// La fecha que viene marcada al crear: el viernes.
export const fechaPorDefecto = (hoy: string) => atajosFecha(hoy).find((x) => x.etiqueta === "Viernes")!.fecha;

// Atrasada: tiene fecha, ya pasó y falta hacerla. Lo que está en revisión ya se entregó: espera al administrador.
export const atrasada = (t: { vence?: string; estado: Estado }, hoy: string) =>
  Boolean(t.vence && t.vence < hoy && t.estado !== "lista" && t.estado !== "en-revision");

export const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const formato = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-CO", { ...o, timeZone: "UTC" });
export const diaCorto = (f: string) => formato({ weekday: "short", day: "numeric", month: "short" }).format(new Date(`${f}T00:00:00Z`));
export const diaMes = (f: string) => formato({ day: "numeric", month: "short" }).format(new Date(`${f}T00:00:00Z`));
// Cómo se dice la fecha de una tarea en una fila.
export const cuando = (vence: string | undefined, hoy: string) => {
  if (!vence) return "Sin fecha";
  if (vence === hoy) return "Hoy";
  if (vence === sumarDias(hoy, 1)) return "Mañana";
  if (vence === sumarDias(hoy, -1)) return "Ayer";
  return diaCorto(vence);
};

// Lo mínimo de una tarea vista que usan estos cálculos (sale de verProyecto).
export interface TareaVista {
  clave: string; titulo: string; modo: "una" | "cada-uno"; estado: Estado; vence?: string;
  aCargo: { id: string; nombre: string }[]; respuestas: { miembroId: string; estado: Estado }[];
}
export interface ProyectoVista<T extends TareaVista = TareaVista> { id: string; titulo: string; tareas: T[] }

// Estado de una tarea para una persona. En una tarea de cada uno, solo si la respuesta se puede ver.
export const estadoDe = (t: TareaVista, miembroId: string): Estado | undefined =>
  t.modo === "una" ? t.estado : (t.respuestas.find((r) => r.miembroId === miembroId)?.estado ?? undefined);

// Orden de las filas: atrasadas primero, después por fecha, y lo que no tiene fecha al final.
export const porFecha = <T extends { vence?: string }>(a: T, b: T) =>
  (a.vence ?? "9999-12-31").localeCompare(b.vence ?? "9999-12-31");

// Por persona: una columna por persona con sus tareas, y al final las que no tienen a nadie.
export const porPersona = <T extends TareaVista>(tareas: T[], miembros: { id: string; nombre: string; rol: string }[]) => ({
  personas: miembros.map((m) => ({ ...m, tareas: tareas.filter((t) => t.aCargo.some((a) => a.id === m.id)).sort(porFecha) })),
  sinDueno: tareas.filter((t) => t.aCargo.length === 0 && t.estado !== "lista"),
});

// Semana: arriba lo atrasado (cualquier fecha), y los siete días con lo que vence en cada uno.
// Lo atrasado sale una sola vez, arriba, aunque su fecha caiga en esta semana.
export const semana = <T extends TareaVista>(tareas: T[], lunes: string, hoy: string) => {
  const atrasadas = lunes === lunesDe(hoy) ? tareas.filter((t) => atrasada(t, hoy)).sort(porFecha) : [];
  const dias = DIAS.map((nombre, i) => {
    const fecha = sumarDias(lunes, i);
    return { nombre, fecha, hoy: fecha === hoy, tareas: tareas.filter((t) => t.vence === fecha && !atrasadas.includes(t)) };
  });
  return { lunes, atrasadas, dias, sinFecha: tareas.filter((t) => !t.vence).length };
};

type Fila<T> = T & { proyectoId: string; proyecto: string };
const filas = <T extends TareaVista>(proyectos: ProyectoVista<T>[]) =>
  proyectos.flatMap((p) => p.tareas.map((t) => ({ ...t, proyectoId: p.id, proyecto: p.titulo }) as Fila<T>));

// E3. Mis tareas de esta semana: lo mío que vence esta semana o ya se atrasó y todavía falta. Solo lo de la persona.
export const misTareasSemana = <T extends TareaVista>(proyectos: ProyectoVista<T>[], miembroId: string, hoy: string) => {
  const domingo = sumarDias(lunesDe(hoy), 6);
  return filas(proyectos)
    .filter((t) => t.vence && t.aCargo.some((a) => a.id === miembroId))
    .filter((t) => {
      const e = estadoDe(t, miembroId) ?? "pendiente";
      if (e === "lista" || e === "en-revision") return false;
      return t.vence! <= domingo;
    })
    .map((t) => ({ ...t, atrasada: t.vence! < hoy }))
    .sort((a, b) => Number(b.atrasada) - Number(a.atrasada) || porFecha(a, b));
};

// E4. Esta semana en tu equipo: atrasadas, por revisar y sin dueño, con la lista de cada número.
export const resumenEquipo = <T extends TareaVista>(proyectos: ProyectoVista<T>[], hoy: string) => {
  const todas = filas(proyectos);
  const domingo = sumarDias(lunesDe(hoy), 6);
  return {
    atrasadas: todas.filter((t) => atrasada(t, hoy)).sort(porFecha),
    // Por revisar: algo entregado espera al administrador (en una tarea de cada uno basta una respuesta).
    porRevisar: todas.filter((t) => t.estado === "en-revision" || t.respuestas.some((r) => r.estado === "en-revision")),
    sinDueno: todas.filter((t) => t.aCargo.length === 0 && t.estado !== "lista"),
    estaSemana: todas.filter((t) => t.vence && t.vence >= hoy && t.vence <= domingo && t.estado !== "lista").sort(porFecha),
    conFecha: todas.some((t) => t.vence),
  };
};

// ---------------------------------------------------------------------------------------------
// T3 (19 dic 2026): el líder de área crea tareas solo para su área. Notion, Teams · Configurar proyectos, 2.4 y T3.
// ---------------------------------------------------------------------------------------------

/** Hasta dónde llega quien crea o edita tareas: todo (Pablo y el Administrador) o un área (el líder de área). */
export type Alcance = { todo: true } | { todo: false; area: string; email: string; miembroId: string };

/** El líder de área solo asigna a personas de su área y a sí mismo. */
export const puedeAsignarA = (al: Alcance, m: { id: string; area?: string | null }) =>
  al.todo || m.id === al.miembroId || (Boolean(m.area) && m.area === al.area);

/**
 * El líder de área solo cambia tareas que creó o que están asignadas a alguien de su área (o a sí mismo).
 * `asignado` es la persona asignada hoy, con su área de hoy.
 */
export const puedeEditarTarea = (al: Alcance, t: { creadaPor?: string }, asignado?: { id: string; area?: string | null }) =>
  al.todo || (Boolean(t.creadaPor) && t.creadaPor === al.email) || Boolean(asignado && puedeAsignarA(al, asignado));

/** Si una tarea es del área: la guardó con esa área, o alguien de esa área la tiene a cargo. */
export const tareaEnArea = (t: { area?: string; aCargo: { id: string }[] }, area: string, areas: Record<string, string | null | undefined>) =>
  t.area === area || t.aCargo.some((m) => areas[m.id] === area);
