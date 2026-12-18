// Edición de un equipo desde el panel de quien administra (18 dic 2026): nombre, proyectos propios y sus tareas.
// Reglas, las mismas de equipos.ts:
// 1. Solo quien administra la plataforma escribe aquí. Nunca ve respuestas: solo cuántas hay por tarea.
// 2. Las tareas viven en equipo_proyectos.tareas, igual que las de un proyecto guiado. No hace falta tocar la base.
// 3. Un proyecto propio es una plantilla sin publicar (slug propio-...), que nadie más ve ni puede iniciar.
// 4. Una tarea con respuestas no se quita ni cambia sus campos o su modo, para no dejar respuestas huérfanas.
// 5. Cada cambio a las tareas se escribe solo si nadie las cambió entre la lectura y la escritura.
import { esAdmin, type Db, type Persona } from "./portal.ts";
import type { Campo, Resultado, Rol, Tarea } from "./equipos.ts";

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const MAX_INSTRUCCIONES = 4000, MAX_COPIAR = 4000, MAX_LISTO = 600, MAX_INTRO = 2000;
// En una tarea, el líder de área cuenta como integrante (ver responsables en equipos.ts).
export const ROLES_TAREA = { lider: "Administrador", responsable: "Responsable de la herramienta", integrante: "Integrante" } as const;

const no = (error: "no-encontrado" | "sin-permiso" | "datos") => ({ ok: false as const, error });
const texto = (v: unknown, max = 120) => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim().slice(0, max) : "");
const si = (v: unknown) => v === true || v === "on" || v === "1";

// Clave legible y única dentro del proyecto: "depurar-la-cartera", "depurar-la-cartera-2"...
export const claveDe = (titulo: string, usadas: string[]) => {
  const base = titulo.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "") || "tarea";
  let clave = base;
  for (let n = 2; usadas.includes(clave); n++) clave = `${base}-${n}`;
  return clave;
};

// Los campos se escriben uno por línea. "fecha: Revisión" pide una fecha; lo demás es texto.
export const leerCampos = (v: unknown, viejos: Campo[] = []): Campo[] => {
  const usadas: string[] = [];
  return texto(v, 2000).split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 8).map((linea) => {
    const esFecha = /^fecha\s*:/i.test(linea);
    const etiqueta = (esFecha ? linea.replace(/^fecha\s*:/i, "") : linea).trim().slice(0, 120) || "Respuesta";
    const tipo = esFecha ? "fecha" : "texto";
    // Si el campo ya existía con la misma etiqueta, conserva su clave.
    const previo = viejos.find((c) => c.etiqueta === etiqueta && !usadas.includes(c.clave));
    const clave = previo?.clave ?? claveDe(etiqueta, [...usadas, ...viejos.map((c) => c.clave)]);
    usadas.push(clave);
    return { clave, etiqueta, tipo } as Campo;
  });
};
export const escribirCampos = (campos: Campo[]) => campos.map((c) => (c.tipo === "fecha" ? `fecha: ${c.etiqueta}` : c.etiqueta)).join("\n");

const equipoActivo = async (db: Db, equipoId: string) => {
  if (!ID.test(equipoId)) return false;
  const [e] = await db`select 1 from equipos where id = ${equipoId} and archivado_at is null`;
  return Boolean(e);
};

export const renombrarEquipo = async (db: Db, p: Persona, equipoId: string, nombre: unknown): Promise<Resultado> => {
  if (!(await esAdmin(db, p))) return no("sin-permiso");
  const n = texto(nombre);
  if (!ID.test(equipoId) || !n) return no("datos");
  const f = await db`update equipos set nombre = ${n} where id = ${equipoId} and archivado_at is null returning id`;
  return f.length ? { ok: true } : no("no-encontrado");
};

// Un equipo visto para editarlo: datos, proyectos con sus tareas y cuántas respuestas tiene cada tarea.
export const equipoParaEditar = async (db: Db, p: Persona, equipoId: string) => {
  if (!(await esAdmin(db, p)) || !ID.test(equipoId)) return undefined;
  const [e] = await db`
    select id, nombre, to_char(acceso_hasta, 'YYYY-MM-DD') as hasta,
           (select count(*)::int from equipo_miembros m where m.equipo_id = e.id and m.archivado_at is null) as personas
    from equipos e where id = ${equipoId} and archivado_at is null`;
  if (!e) return undefined;
  const [proyectos, conteo] = await Promise.all([
    db`select id, plantilla_slug, titulo, intro, tareas from equipo_proyectos where equipo_id = ${equipoId} order by created_at`,
    db`select proyecto_id, tarea_clave, count(*)::int as n from equipo_respuestas where equipo_id = ${equipoId} group by 1, 2`,
  ]);
  const respuestas = (proyecto: string, clave: string) =>
    (conteo.find((c) => c.proyecto_id === proyecto && c.tarea_clave === clave)?.n as number | undefined) ?? 0;
  return {
    id: e.id as string, nombre: e.nombre as string, hasta: e.hasta as string, personas: e.personas as number,
    proyectos: proyectos.map((x) => ({
      id: x.id as string, slug: x.plantilla_slug as string, propio: String(x.plantilla_slug).startsWith("propio-"),
      titulo: x.titulo as string, intro: x.intro as string,
      tareas: (x.tareas as Tarea[]).map((t) => ({ ...t, respuestas: respuestas(x.id as string, t.clave) })),
    })),
  };
};

// Un proyecto hecho para este equipo, sin plantilla publicada. Arranca vacío y se le suman tareas.
export const crearProyectoPropio = async (
  db: Db, p: Persona, equipoId: string, d: { titulo: unknown; intro?: unknown },
): Promise<Resultado<{ id: string }>> => {
  if (!(await esAdmin(db, p))) return no("sin-permiso");
  const titulo = texto(d.titulo, 160), intro = texto(d.intro, MAX_INTRO);
  if (!titulo) return no("datos");
  if (!(await equipoActivo(db, equipoId))) return no("no-encontrado");
  const slug = `propio-${crypto.randomUUID()}`;
  const [f] = await db`
    with pl as (insert into equipo_plantillas (slug, titulo, intro, tareas, publicada) values (${slug}, ${titulo}, ${intro}, '[]'::jsonb, false) returning slug)
    insert into equipo_proyectos (equipo_id, plantilla_slug, titulo, intro, tareas)
    select ${equipoId}::uuid, slug, ${titulo}, ${intro}, '[]'::jsonb from pl returning id`;
  return { ok: true, id: f.id as string };
};

export const editarProyecto = async (
  db: Db, p: Persona, equipoId: string, proyectoId: string, d: { titulo: unknown; intro?: unknown },
): Promise<Resultado> => {
  if (!(await esAdmin(db, p))) return no("sin-permiso");
  const titulo = texto(d.titulo, 160), intro = texto(d.intro, MAX_INTRO);
  if (!ID.test(equipoId) || !ID.test(proyectoId) || !titulo) return no("datos");
  const f = await db`update equipo_proyectos set titulo = ${titulo}, intro = ${intro} where id = ${proyectoId} and equipo_id = ${equipoId} returning id`;
  return f.length ? { ok: true } : no("no-encontrado");
};

// Lee las tareas, aplica el cambio y escribe solo si nadie las cambió en el medio.
const cambiarTareas = async (
  db: Db, p: Persona, equipoId: string, proyectoId: string,
  cambio: (tareas: Tarea[], conRespuestas: Set<string>) => Tarea[] | undefined,
): Promise<Resultado> => {
  if (!(await esAdmin(db, p))) return no("sin-permiso");
  if (!ID.test(equipoId) || !ID.test(proyectoId)) return no("datos");
  const [x] = await db`
    select p.tareas from equipo_proyectos p join equipos e on e.id = p.equipo_id
    where p.id = ${proyectoId} and p.equipo_id = ${equipoId} and e.archivado_at is null`;
  if (!x) return no("no-encontrado");
  const viejas = x.tareas as Tarea[];
  const usadas = await db`select distinct tarea_clave from equipo_respuestas where equipo_id = ${equipoId} and proyecto_id = ${proyectoId}`;
  const nuevas = cambio(structuredClone(viejas), new Set(usadas.map((u) => u.tarea_clave as string)));
  if (!nuevas) return no("datos");
  const f = await db`
    update equipo_proyectos set tareas = ${JSON.stringify(nuevas)}::jsonb
    where id = ${proyectoId} and equipo_id = ${equipoId} and tareas = ${JSON.stringify(viejas)}::jsonb returning id`;
  return f.length ? { ok: true } : no("datos");
};

export interface DatosTarea {
  clave?: unknown; titulo: unknown; rol: unknown; modo?: unknown; quienes?: unknown; revision?: unknown;
  instrucciones?: unknown; copiar?: unknown; listoCuando?: unknown; campos?: unknown; antesDe?: unknown;
}

// Crea una tarea al final (o antes de otra), o la cambia si llega su clave.
export const guardarTarea = (db: Db, p: Persona, equipoId: string, proyectoId: string, d: DatosTarea) =>
  cambiarTareas(db, p, equipoId, proyectoId, (tareas, conRespuestas) => {
    const titulo = texto(d.titulo, 160), instrucciones = texto(d.instrucciones, MAX_INSTRUCCIONES);
    const rol = typeof d.rol === "string" && Object.hasOwn(ROLES_TAREA, d.rol) ? (d.rol as Rol) : undefined;
    const modo = d.modo === "cada-uno" ? "cada-uno" : "una";
    if (!titulo || !instrucciones || !rol) return undefined;
    const clave = texto(d.clave, 60);
    const i = clave ? tareas.findIndex((t) => t.clave === clave) : -1;
    if (clave && i < 0) return undefined;
    const vieja = i >= 0 ? tareas[i] : undefined;
    const bloqueada = vieja ? conRespuestas.has(vieja.clave) : false;
    const tarea: Tarea = {
      clave: vieja?.clave ?? claveDe(titulo, tareas.map((t) => t.clave)),
      titulo, rol,
      modo: bloqueada ? vieja!.modo : modo,
      ...(((bloqueada ? vieja!.modo : modo) === "cada-uno") ? { quienes: d.quienes === "integrantes" ? "integrantes" as const : "todos" as const } : {}),
      revision: si(d.revision),
      instrucciones,
      ...(texto(d.copiar, MAX_COPIAR) ? { copiar: texto(d.copiar, MAX_COPIAR) } : {}),
      listoCuando: texto(d.listoCuando, MAX_LISTO),
      campos: bloqueada ? vieja!.campos : leerCampos(d.campos, vieja?.campos),
    };
    if (vieja) tareas[i] = tarea;
    else {
      const antes = tareas.findIndex((t) => t.clave === d.antesDe);
      tareas.splice(antes >= 0 ? antes : tareas.length, 0, tarea);
    }
    return tareas;
  });

// Sube o baja una tarea un puesto. El orden importa: la siguiente tarea es la primera que falta.
export const moverTarea = (db: Db, p: Persona, equipoId: string, proyectoId: string, clave: unknown, hacia: unknown) =>
  cambiarTareas(db, p, equipoId, proyectoId, (tareas) => {
    const i = tareas.findIndex((t) => t.clave === clave);
    const j = hacia === "arriba" ? i - 1 : hacia === "abajo" ? i + 1 : -1;
    if (i < 0 || j < 0 || j >= tareas.length) return undefined;
    [tareas[i], tareas[j]] = [tareas[j]!, tareas[i]!];
    return tareas;
  });

// Quita una tarea que nadie ha entregado. Con respuestas, no se puede.
export const quitarTarea = async (db: Db, p: Persona, equipoId: string, proyectoId: string, clave: unknown) => {
  const r = await cambiarTareas(db, p, equipoId, proyectoId, (tareas, conRespuestas) => {
    if (typeof clave !== "string" || conRespuestas.has(clave) || !tareas.some((t) => t.clave === clave)) return undefined;
    return tareas.filter((t) => t.clave !== clave);
  });
  if (r.ok) await db`delete from equipo_asignaciones where equipo_id = ${equipoId} and proyecto_id = ${proyectoId} and tarea_clave = ${String(clave)}`;
  return r;
};
