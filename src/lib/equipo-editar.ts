// Edición de un equipo desde el panel de quien administra (18 dic 2026): nombre, proyectos propios y sus tareas.
// Reglas, las mismas de equipos.ts:
// 1. Solo quien administra la plataforma escribe aquí. Nunca ve respuestas: solo cuántas hay por tarea.
// 2. Las tareas viven en equipo_proyectos.tareas, igual que las de un proyecto guiado. No hace falta tocar la base.
// 3. Un proyecto propio es una plantilla sin publicar (slug propio-...), que nadie más ve ni puede iniciar.
// 4. Una tarea con respuestas no se quita ni cambia sus campos o su modo, para no dejar respuestas huérfanas.
// 5. Cada cambio a las tareas se escribe solo si nadie las cambió entre la lectura y la escritura.
// 6. Cortes T1 y T2 (19 dic 2026): una tarea se crea con título, persona y fecha. La crean quien administra la plataforma
//    (en este panel) y el Administrador de la empresa (dentro del equipo).
// 7. Corte T3 (19 dic 2026): el líder de área también crea tareas, solo para personas de su área y para sí mismo, y solo
//    cambia persona y fecha de las que creó o están asignadas a alguien de su área. La tarea guarda el área de la persona.
import { esAdmin, type Db, type Persona } from "./portal.ts";
import { accesoEquipo, type Campo, type Resultado, type Rol, type Tarea } from "./equipos.ts";
import { camposDeEntrega, esFechaValida, leerEntrega, lunesDe, puedeAsignarA, puedeEditarTarea, type Alcance } from "./equipo-tareas.ts";

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const MAX_INSTRUCCIONES = 4000, MAX_COPIAR = 4000, MAX_LISTO = 600, MAX_INTRO = 2000;
// En una tarea, el líder de área cuenta como integrante (ver responsables en equipos.ts).
export const ROLES_TAREA = { lider: "Administrador", responsable: "Responsable de la herramienta", integrante: "Integrante" } as const;

const no = (error: "no-encontrado" | "sin-permiso" | "datos" | "vencido") => ({ ok: false as const, error });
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
    // Si el campo ya existía con la misma etiqueta, conserva su clave, y si pedía un enlace lo sigue pidiendo.
    const previo = viejos.find((c) => c.etiqueta === etiqueta && !usadas.includes(c.clave));
    const tipo = esFecha ? "fecha" : previo?.tipo === "enlace" ? "enlace" : "texto";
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
  const [proyectos, conteo, miembros, asignaciones] = await Promise.all([
    db`select id, plantilla_slug, titulo, intro, tareas from equipo_proyectos where equipo_id = ${equipoId} order by created_at`,
    db`select proyecto_id, tarea_clave, count(*)::int as n from equipo_respuestas where equipo_id = ${equipoId} group by 1, 2`,
    // Para elegir persona al crear una tarea (T1). Solo nombre y rol: el panel no muestra correos ni respuestas.
    db`select id, nombre, rol from equipo_miembros where equipo_id = ${equipoId} and archivado_at is null order by created_at, nombre`,
    db`select proyecto_id, tarea_clave, miembro_id from equipo_asignaciones where equipo_id = ${equipoId}`,
  ]);
  const asignado = (proyecto: string, clave: string) =>
    asignaciones.find((x) => x.proyecto_id === proyecto && x.tarea_clave === clave)?.miembro_id as string | undefined;
  const respuestas = (proyecto: string, clave: string) =>
    (conteo.find((c) => c.proyecto_id === proyecto && c.tarea_clave === clave)?.n as number | undefined) ?? 0;
  return {
    id: e.id as string, nombre: e.nombre as string, hasta: e.hasta as string, personas: e.personas as number,
    miembros: miembros.map((m) => ({ id: m.id as string, nombre: m.nombre as string, rol: m.rol as Rol })),
    proyectos: proyectos.map((x) => ({
      id: x.id as string, slug: x.plantilla_slug as string, propio: String(x.plantilla_slug).startsWith("propio-"),
      titulo: x.titulo as string, intro: x.intro as string,
      tareas: (x.tareas as Tarea[]).map((t) => ({ ...t, respuestas: respuestas(x.id as string, t.clave), asignada: asignado(x.id as string, t.clave) })),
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
  vence?: unknown; // si llega vacío se quita la fecha; si no llega, se conserva la que tenía
  persona?: unknown; // id de un miembro; vacío vuelve a ser del rol; si no llega, no cambia
}

// Crea una tarea al final (o antes de otra), o la cambia si llega su clave. Si llega persona, también la asigna.
export const guardarTarea = async (db: Db, p: Persona, equipoId: string, proyectoId: string, d: DatosTarea): Promise<Resultado> => {
  const persona = d.persona === undefined || d.persona === null ? undefined : String(d.persona);
  if (persona && !ID.test(persona)) return no("datos");
  if (persona) {
    const [m] = await db`select 1 from equipo_miembros where id = ${persona} and equipo_id = ${equipoId} and archivado_at is null`;
    if (!m) return no("datos");
  }
  let guardada = "";
  const r = await cambiarTareas(db, p, equipoId, proyectoId, (tareas, conRespuestas) => {
    const titulo = texto(d.titulo, 160), instrucciones = texto(d.instrucciones, MAX_INSTRUCCIONES);
    const rol = typeof d.rol === "string" && Object.hasOwn(ROLES_TAREA, d.rol) ? (d.rol as Rol) : undefined;
    const modo = d.modo === "cada-uno" ? "cada-uno" : "una";
    const clave = texto(d.clave, 60);
    const i = clave ? tareas.findIndex((t) => t.clave === clave) : -1;
    if (clave && i < 0) return undefined;
    const vieja = i >= 0 ? tareas[i] : undefined;
    // Una tarea con fecha (T1) puede no tener instrucciones: el título basta.
    if (!titulo || !rol || (!instrucciones && !vieja?.vence && !esFechaValida(d.vence))) return undefined;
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
      // Lo de T1 se conserva al editar con el formulario completo, que no lo muestra todo.
      ...(vieja?.entrega ? { entrega: vieja.entrega } : {}),
      ...(vieja?.origen ? { origen: vieja.origen } : {}),
      ...(vieja?.creadaPor ? { creadaPor: vieja.creadaPor } : {}),
    };
    const vence = d.vence === undefined ? vieja?.vence : esFechaValida(d.vence) ? d.vence : undefined;
    if (d.vence !== undefined && d.vence !== "" && d.vence !== null && !esFechaValida(d.vence)) return undefined;
    if (vence) tarea.vence = vence;
    if (vieja) tareas[i] = tarea;
    else {
      const antes = tareas.findIndex((t) => t.clave === d.antesDe);
      tareas.splice(antes >= 0 ? antes : tareas.length, 0, tarea);
    }
    guardada = tarea.clave;
    return tareas;
  });
  if (!r.ok || persona === undefined) return r;
  if (persona === "") await db`delete from equipo_asignaciones where equipo_id = ${equipoId} and proyecto_id = ${proyectoId} and tarea_clave = ${guardada}`;
  else await db`
    insert into equipo_asignaciones (equipo_id, proyecto_id, tarea_clave, miembro_id) values (${equipoId}, ${proyectoId}, ${guardada}, ${persona})
    on conflict (proyecto_id, tarea_clave) do update set miembro_id = excluded.miembro_id`;
  return r;
};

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

// Quién puede crear tareas y cambiar su persona y fecha (T1): quien administra la plataforma, o el Administrador
// de la empresa en su equipo con el acceso vigente. El líder de área llega en T3.
const puedeCrear = async (db: Db, p: Persona, equipoId: string): Promise<Resultado<{ alcance: Alcance }>> => {
  if (!ID.test(equipoId)) return no("no-encontrado");
  if (await esAdmin(db, p)) return (await equipoActivo(db, equipoId)) ? { ok: true, alcance: { todo: true } } : no("no-encontrado");
  const a = await accesoEquipo(db, p, equipoId);
  if (!a) return no("no-encontrado");
  if (a.rol === "lider") return a.vencido ? no("vencido") : { ok: true, alcance: { todo: true } };
  // T3. El líder de área, solo si ya tiene un área (se la asigna el Administrador en Tu equipo).
  if (a.rol !== "lider-area") return no("sin-permiso");
  const [m] = await db`select area from equipo_miembros where id = ${a.miembroId}`;
  if (!m?.area) return no("sin-permiso");
  return a.vencido ? no("vencido") : { ok: true, alcance: { todo: false, area: m.area as string, email: p.email, miembroId: a.miembroId } };
};

// Con qué rol queda una tarea según la persona a la que se asigna. Solo cuenta si un día se le quita la persona.
const rolDeTarea = (rol: string): Rol => (rol === "lider" || rol === "responsable" ? rol : "integrante");

export interface DatosTareaRapida {
  titulo: unknown; persona: unknown; vence: unknown;
  instrucciones?: unknown; copiar?: unknown; revision?: unknown; entrega?: unknown; listoCuando?: unknown;
}

// T4 (ritmo): cuántas tareas sin terminar tiene la persona con fecha en esa misma semana, sin contar la nueva.
// Es un aviso suave: no impide crearla.
const tareasEnSemana = async (db: Db, equipoId: string, miembroId: string, vence: string, sin: { proyecto: string; clave: string }) => {
  const lunes = lunesDe(vence);
  const [asignadas, proyectos, listas] = await Promise.all([
    db`select proyecto_id, tarea_clave from equipo_asignaciones where equipo_id = ${equipoId} and miembro_id = ${miembroId}`,
    db`select id, tareas from equipo_proyectos where equipo_id = ${equipoId}`,
    db`select proyecto_id, tarea_clave from equipo_respuestas where equipo_id = ${equipoId} and estado = 'lista'`,
  ]);
  return asignadas.filter((x) => {
    if (x.proyecto_id === sin.proyecto && x.tarea_clave === sin.clave) return false;
    if (listas.some((l) => l.proyecto_id === x.proyecto_id && l.tarea_clave === x.tarea_clave)) return false;
    const t = (proyectos.find((p) => p.id === x.proyecto_id)?.tareas as Tarea[] | undefined)?.find((y) => y.clave === x.tarea_clave);
    return Boolean(t?.vence && lunesDe(t.vence) === lunes);
  }).length;
};

// T1. Una tarea en una línea: título, persona y fecha. Queda de una respuesta, asignada a esa persona, al final del proyecto.
// La tarea y su persona se escriben en una sola instrucción, y solo si nadie cambió las tareas en el medio.
export const crearTareaRapida = async (
  db: Db, p: Persona, equipoId: string, proyectoId: string, d: DatosTareaRapida,
): Promise<Resultado<{ clave: string; yaTenia: number }>> => {
  const g = await puedeCrear(db, p, equipoId);
  if (!g.ok) return g;
  const titulo = texto(d.titulo, 160), persona = typeof d.persona === "string" ? d.persona : "";
  if (!ID.test(proyectoId) || !titulo || !ID.test(persona) || !esFechaValida(d.vence)) return no("datos");
  const vence = d.vence;
  const [m] = await db`select id, rol, area from equipo_miembros where id = ${persona} and equipo_id = ${equipoId} and archivado_at is null`;
  if (!m) return no("datos");
  if (!puedeAsignarA(g.alcance, { id: m.id as string, area: m.area as string | null })) return no("sin-permiso");
  const entrega = leerEntrega(d.entrega);
  // Dos intentos: si otra persona cambió las tareas justo en ese momento, se vuelve a leer y se agrega encima.
  for (let intento = 0; intento < 2; intento++) {
    const [x] = await db`select tareas from equipo_proyectos where id = ${proyectoId} and equipo_id = ${equipoId}`;
    if (!x) return no("no-encontrado");
    const viejas = x.tareas as Tarea[];
    const copiar = texto(d.copiar, MAX_COPIAR);
    const tarea: Tarea = {
      clave: claveDe(titulo, viejas.map((t) => t.clave)),
      titulo, rol: rolDeTarea(m.rol as string), modo: "una", revision: si(d.revision),
      instrucciones: texto(d.instrucciones, MAX_INSTRUCCIONES),
      ...(copiar ? { copiar } : {}),
      listoCuando: texto(d.listoCuando, MAX_LISTO),
      campos: camposDeEntrega(entrega),
      vence, entrega, origen: "manual", creadaPor: p.email,
      ...(m.area ? { area: m.area as string } : {}),
    };
    const f = await db`
      with u as (
        update equipo_proyectos set tareas = ${JSON.stringify([...viejas, tarea])}::jsonb
        where id = ${proyectoId} and equipo_id = ${equipoId} and tareas = ${JSON.stringify(viejas)}::jsonb
        returning equipo_id, id)
      insert into equipo_asignaciones (equipo_id, proyecto_id, tarea_clave, miembro_id)
      select equipo_id, id, ${tarea.clave}, ${persona}::uuid from u
      on conflict (proyecto_id, tarea_clave) do update set miembro_id = excluded.miembro_id
      returning miembro_id`;
    if (f.length) {
      return { ok: true, clave: tarea.clave, yaTenia: await tareasEnSemana(db, equipoId, persona, vence, { proyecto: proyectoId, clave: tarea.clave }) };
    }
  }
  return no("datos");
};

// Cambiar la persona y la fecha de una tarea que ya existe. Sin persona, vuelve a ser de quien tenga el rol.
// Sin fecha, la tarea deja de salir en Semana. Lo puede hacer quien puede crear tareas.
export const cambiarPersonaYFecha = async (
  db: Db, p: Persona, equipoId: string, proyectoId: string, clave: unknown, d: { persona?: unknown; vence?: unknown },
): Promise<Resultado> => {
  const g = await puedeCrear(db, p, equipoId);
  if (!g.ok) return g;
  if (!ID.test(proyectoId) || typeof clave !== "string") return no("datos");
  const persona = d.persona === "" || d.persona === null || d.persona === undefined ? null : String(d.persona);
  if (persona !== null && !ID.test(persona)) return no("datos");
  if (d.vence !== undefined && d.vence !== "" && !esFechaValida(d.vence)) return no("datos");
  let nueva: { id: string; area: string | null } | undefined;
  if (persona) {
    const [m] = await db`select id, area from equipo_miembros where id = ${persona} and equipo_id = ${equipoId} and archivado_at is null`;
    if (!m) return no("datos");
    nueva = { id: m.id as string, area: (m.area as string | null) ?? null };
  }
  const [x] = await db`select tareas from equipo_proyectos where id = ${proyectoId} and equipo_id = ${equipoId}`;
  const viejas = x?.tareas as Tarea[] | undefined;
  const i = viejas?.findIndex((t) => t.clave === clave) ?? -1;
  if (!viejas || i < 0) return no("no-encontrado");
  // T3. El líder de área solo toca lo que creó o lo de su área, y solo se lo pasa a alguien de su área. No la deja sin persona.
  if (!g.alcance.todo) {
    const [hoy] = await db`
      select m.id, m.area from equipo_asignaciones a join equipo_miembros m on m.id = a.miembro_id
      where a.equipo_id = ${equipoId} and a.proyecto_id = ${proyectoId} and a.tarea_clave = ${clave}`;
    if (!puedeEditarTarea(g.alcance, viejas[i]!, hoy && { id: hoy.id as string, area: hoy.area as string | null })) return no("sin-permiso");
    if (d.persona !== undefined && (!nueva || !puedeAsignarA(g.alcance, nueva))) return no("sin-permiso");
  }
  const nuevas = structuredClone(viejas);
  const t = nuevas[i]!;
  if (d.vence !== undefined) {
    if (esFechaValida(d.vence)) t.vence = d.vence;
    else delete t.vence;
  }
  // La tarea guarda el área de su persona, para verla por área. Sin persona, sin área.
  if (d.persona !== undefined) {
    if (nueva?.area) t.area = nueva.area;
    else delete t.area;
  }
  if (JSON.stringify(nuevas) !== JSON.stringify(viejas)) {
    const f = await db`
      update equipo_proyectos set tareas = ${JSON.stringify(nuevas)}::jsonb
      where id = ${proyectoId} and equipo_id = ${equipoId} and tareas = ${JSON.stringify(viejas)}::jsonb returning id`;
    if (!f.length) return no("datos");
  }
  if (d.persona !== undefined) {
    if (persona === null) await db`delete from equipo_asignaciones where equipo_id = ${equipoId} and proyecto_id = ${proyectoId} and tarea_clave = ${clave}`;
    else await db`
      insert into equipo_asignaciones (equipo_id, proyecto_id, tarea_clave, miembro_id)
      values (${equipoId}, ${proyectoId}, ${clave}, ${persona})
      on conflict (proyecto_id, tarea_clave) do update set miembro_id = excluded.miembro_id`;
  }
  return { ok: true };
};
