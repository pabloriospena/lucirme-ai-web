// Producto para equipos. Toda lectura y escritura de los datos de un equipo pasa por aquí.
// Reglas:
// 1. Primero se comprueba que quien pregunta es miembro activo de ese equipo. Lo ajeno responde igual que lo inexistente.
// 2. El líder ve las respuestas del equipo. Cada persona ve las suyas y las compartidas.
// 3. Quien administra la plataforma crea equipos y ve el avance, nunca las respuestas.
// 4. Con el acceso vencido se puede leer y no escribir.
// Recibe la conexión como parámetro para poder probarse con una base local.
import { esAdmin, type Db, type Persona } from "./portal.ts";

export const ROLES = { lider: "Administrador", "lider-area": "Líder de área", responsable: "Responsable de la herramienta", integrante: "Integrante" } as const;
export type Rol = keyof typeof ROLES;

// "enlace" pide una dirección http o https (cortes T1 y T2, 19 dic 2026).
export interface Campo { clave: string; etiqueta: string; tipo: "texto" | "fecha" | "enlace" }
export interface Tarea {
  clave: string;
  titulo: string;
  rol: Rol;
  modo: "una" | "cada-uno"; // una respuesta del equipo, o una por persona
  quienes?: "todos" | "integrantes"; // solo cuando modo es "cada-uno"
  revision: boolean; // el líder la revisa antes de darla por lista
  instrucciones: string;
  copiar?: string;
  listoCuando: string;
  campos: Campo[];
  // Cortes T1 y T2 (19 dic 2026), todos opcionales: las tareas viejas no los tienen y siguen igual.
  vence?: string; // fecha límite AAAA-MM-DD. Sin fecha no sale en Semana ni como atrasada
  entrega?: string[]; // lo que se eligió con botones al crearla: hecha, texto, enlace, archivo, fecha
  origen?: "manual" | "plantilla" | "iniciativa" | "ia";
  creadaPor?: string; // correo de quien la creó. No se muestra al equipo
  area?: string; // corte T3: el área de la persona asignada al crearla o cambiarla, para verla por área
}
export type Estado = "pendiente" | "en-curso" | "en-revision" | "devuelta" | "lista";
export type Falla = "no-encontrado" | "sin-permiso" | "vencido" | "datos";
export type Resultado<T = {}> = ({ ok: true } & T) | { ok: false; error: Falla };

const no = (error: Falla) => ({ ok: false as const, error });
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_TEXTO = 2000;

// El formulario envía los saltos de línea como dos caracteres y el campo los cuenta como uno.
const texto = (v: unknown, max = 120) => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim().slice(0, max) : "");
const correo = (v: unknown) => {
  const c = texto(v, 160).toLowerCase();
  return CORREO.test(c) ? c : "";
};
const esRol = (v: unknown): v is Rol => typeof v === "string" && Object.hasOwn(ROLES, v);
const esFecha = (v: unknown): v is string =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v);
const fecha = (v: unknown) => {
  try { return esFecha(v) ? v : ""; } catch { return ""; }
};

// Equipos activos de la persona.
export const equiposDe = (db: Db, p: Persona) => db`
  select e.id, e.nombre, m.rol from equipos e join equipo_miembros m on m.equipo_id = e.id
  where m.email = ${p.email} and m.archivado_at is null and e.archivado_at is null order by e.created_at`;

export const accesoEquipo = async (db: Db, p: Persona, equipoId: string) => {
  if (!ID.test(equipoId)) return undefined;
  const [f] = await db`
    select e.id, e.nombre, to_char(e.acceso_hasta, 'YYYY-MM-DD') as hasta,
           e.acceso_hasta < (now() at time zone 'America/Bogota')::date as vencido,
           m.id as miembro_id, m.rol
    from equipos e join equipo_miembros m on m.equipo_id = e.id
    where e.id = ${equipoId} and e.archivado_at is null and m.email = ${p.email} and m.archivado_at is null`;
  if (!f) return undefined;
  return {
    id: f.id as string, nombre: f.nombre as string, hasta: f.hasta as string, vencido: Boolean(f.vencido),
    miembroId: f.miembro_id as string, rol: f.rol as Rol,
  };
};

// Quién puede manejar los miembros: el líder del equipo (con acceso vigente) o quien administra.
const gestor = async (db: Db, p: Persona, equipoId: string): Promise<Resultado> => {
  if (!ID.test(equipoId)) return no("no-encontrado");
  if (await esAdmin(db, p)) {
    const [e] = await db`select 1 from equipos where id = ${equipoId} and archivado_at is null`;
    return e ? { ok: true } : no("no-encontrado");
  }
  const a = await accesoEquipo(db, p, equipoId);
  if (!a) return no("no-encontrado");
  if (a.rol !== "lider") return no("sin-permiso");
  return a.vencido ? no("vencido") : { ok: true };
};

export const crearEquipo = async (
  db: Db, p: Persona, d: { nombre: unknown; hasta: unknown; liderCorreo: unknown; liderNombre: unknown },
): Promise<Resultado<{ id: string }>> => {
  if (!(await esAdmin(db, p))) return no("sin-permiso");
  const nombre = texto(d.nombre), hasta = fecha(d.hasta), email = correo(d.liderCorreo), lider = texto(d.liderNombre);
  if (!nombre || !hasta || !email || !lider) return no("datos");
  const [f] = await db`
    with e as (insert into equipos (nombre, acceso_hasta) values (${nombre}, ${hasta}) returning id)
    insert into equipo_miembros (equipo_id, email, nombre, rol)
    select id, ${email}, ${lider}, 'lider' from e returning equipo_id`;
  return { ok: true, id: f.equipo_id as string };
};

export const fijarAcceso = async (db: Db, p: Persona, equipoId: string, hasta: unknown): Promise<Resultado> => {
  if (!(await esAdmin(db, p))) return no("sin-permiso");
  if (!ID.test(equipoId) || !fecha(hasta)) return no("datos");
  const f = await db`update equipos set acceso_hasta = ${fecha(hasta)} where id = ${equipoId} returning id`;
  return f.length ? { ok: true } : no("no-encontrado");
};

// Un equipo no se borra: se archiva y deja de verse.
export const archivarEquipo = async (db: Db, p: Persona, equipoId: string): Promise<Resultado> => {
  if (!(await esAdmin(db, p))) return no("sin-permiso");
  if (!ID.test(equipoId)) return no("datos");
  const f = await db`update equipos set archivado_at = now() where id = ${equipoId} and archivado_at is null returning id`;
  return f.length ? { ok: true } : no("no-encontrado");
};

// Si la tabla de db/017 todavía no está en la base, ningún equipo está en prueba.
export const enPrueba = async (db: Db, equipoId: string) => {
  try {
    const [f] = await db`select 1 from equipo_empresas where equipo_id = ${equipoId} and estado = 'prueba'`;
    return Boolean(f);
  } catch {
    return false;
  }
};

// Agrega una persona. Si estaba archivada, vuelve. Si ya está activa, no cambia nada: para eso está cambiarRol.
export const agregarMiembro = async (
  db: Db, p: Persona, equipoId: string, d: { correo: unknown; nombre: unknown; rol: unknown },
): Promise<Resultado> => {
  const g = await gestor(db, p, equipoId);
  if (!g.ok) return g;
  // Una empresa que llegó sola por /empresas/empezar no suma personas hasta que Pablo la activa (db/017).
  if (!(await esAdmin(db, p)) && (await enPrueba(db, equipoId))) return no("sin-permiso");
  const email = correo(d.correo), nombre = texto(d.nombre);
  if (!email || !nombre || !esRol(d.rol)) return no("datos");
  const f = await db`
    insert into equipo_miembros (equipo_id, email, nombre, rol) values (${equipoId}, ${email}, ${nombre}, ${d.rol})
    on conflict (equipo_id, email) do update set nombre = excluded.nombre, rol = excluded.rol, archivado_at = null
      where equipo_miembros.archivado_at is not null
    returning id`;
  return f.length ? { ok: true } : no("datos");
};

// El equipo nunca queda sin líder: la condición va dentro de la misma instrucción que escribe.
export const cambiarRol = async (db: Db, p: Persona, equipoId: string, miembroId: string, rol: unknown): Promise<Resultado> => {
  const g = await gestor(db, p, equipoId);
  if (!g.ok) return g;
  if (!ID.test(miembroId) || !esRol(rol)) return no("datos");
  const f = await db`
    update equipo_miembros m set rol = ${rol}
    where m.id = ${miembroId} and m.equipo_id = ${equipoId} and m.archivado_at is null
      and (m.rol <> 'lider' or ${rol}::text = 'lider' or exists (
        select 1 from equipo_miembros o where o.equipo_id = m.equipo_id and o.id <> m.id and o.rol = 'lider' and o.archivado_at is null))
    returning m.id`;
  return f.length ? { ok: true } : no("datos");
};

export const archivarMiembro = async (db: Db, p: Persona, equipoId: string, miembroId: string): Promise<Resultado> => {
  const g = await gestor(db, p, equipoId);
  if (!g.ok) return g;
  if (!ID.test(miembroId)) return no("datos");
  const f = await db`
    update equipo_miembros m set archivado_at = now()
    where m.id = ${miembroId} and m.equipo_id = ${equipoId} and m.archivado_at is null
      and (m.rol <> 'lider' or exists (
        select 1 from equipo_miembros o where o.equipo_id = m.equipo_id and o.id <> m.id and o.rol = 'lider' and o.archivado_at is null))
    returning m.id`;
  if (!f.length) return no("datos");
  await db`delete from equipo_asignaciones where equipo_id = ${equipoId} and miembro_id = ${miembroId}`;
  return { ok: true };
};

// El equipo visto por un miembro. Solo el líder ve los correos.
export const verEquipo = async (db: Db, p: Persona, equipoId: string) => {
  const a = await accesoEquipo(db, p, equipoId);
  if (!a) return undefined;
  const [miembros, proyectos] = await Promise.all([
    db`select id, nombre, rol, email from equipo_miembros where equipo_id = ${a.id} and archivado_at is null order by created_at, nombre`,
    db`select id, titulo, intro from equipo_proyectos where equipo_id = ${a.id} order by created_at`,
  ]);
  // T3. El líder de área ve primero su área: se leen las áreas solo para él (el Administrador ve todo).
  const areas: Record<string, string | null> = a.rol === "lider-area"
    ? Object.fromEntries((await db`select id, area from equipo_miembros where equipo_id = ${a.id} and archivado_at is null`).map((m) => [m.id as string, (m.area as string | null) ?? null]))
    : {};
  return {
    ...a,
    area: areas[a.miembroId] ?? undefined,
    areas,
    miembros: miembros.map((m) => ({
      id: m.id as string, nombre: m.nombre as string, rol: m.rol as Rol,
      correo: a.rol === "lider" ? (m.email as string) : undefined,
    })),
    proyectos: proyectos.map((x) => ({ id: x.id as string, titulo: x.titulo as string, intro: x.intro as string })),
  };
};

export const iniciarProyecto = async (db: Db, p: Persona, equipoId: string, slug: unknown): Promise<Resultado<{ id: string }>> => {
  const g = await gestor(db, p, equipoId);
  if (!g.ok) return g;
  const [f] = await db`
    insert into equipo_proyectos (equipo_id, plantilla_slug, titulo, intro, tareas)
    select ${equipoId}::uuid, slug, titulo, intro, tareas from equipo_plantillas where slug = ${texto(slug)} and publicada
    on conflict (equipo_id, plantilla_slug) do update set titulo = equipo_proyectos.titulo
    returning id`;
  return f ? { ok: true, id: f.id as string } : no("no-encontrado");
};

// Plantillas publicadas que quien administra puede iniciar en un equipo. Un equipo puede llevar varias.
export const plantillasPublicadas = async (db: Db, p: Persona) => {
  if (!(await esAdmin(db, p))) return undefined;
  const f = await db`select slug, titulo from equipo_plantillas where publicada order by slug`;
  return f.map((x) => ({ slug: x.slug as string, titulo: x.titulo as string }));
};

// El proyecto siempre se busca junto con el equipo: un id de otro equipo no existe.
const leerProyecto = async (db: Db, equipoId: string, proyectoId: string) => {
  if (!ID.test(proyectoId)) return undefined;
  const [f] = await db`select id, titulo, intro, tareas from equipo_proyectos where id = ${proyectoId} and equipo_id = ${equipoId}`;
  if (!f) return undefined;
  return { id: f.id as string, titulo: f.titulo as string, intro: f.intro as string, tareas: f.tareas as Tarea[] };
};

type Miembro = { id: string; nombre: string; rol: Rol };

// A quién le toca una tarea.
const responsables = (t: Tarea, miembros: Miembro[], asignado?: string) => {
  // Para las tareas, el líder de área cuenta como integrante: hace el trabajo de su área y además valida evidencias.
  const comoTarea = (r: Rol) => (r === "lider-area" ? "integrante" : r);
  // Una tarea asignada a alguien es solo de esa persona, sea de una respuesta o de una por persona (T1, 19 dic 2026).
  if (asignado) return miembros.filter((m) => m.id === asignado);
  if (t.modo === "cada-uno") return t.quienes === "integrantes" ? miembros.filter((m) => comoTarea(m.rol) === "integrante") : miembros;
  return miembros.filter((m) => comoTarea(m.rol) === t.rol);
};

const estadoDe = (t: Tarea, aCargo: Miembro[], respuestas: any[]): Estado => {
  if (t.modo === "una") return (respuestas[0]?.estado as Estado) ?? "pendiente";
  const listas = new Set(respuestas.filter((r) => r.estado === "lista").map((r) => r.miembro_id));
  if (aCargo.length && aCargo.every((m) => listas.has(m.id))) return "lista";
  if (respuestas.some((r) => r.estado === "en-revision")) return "en-revision";
  return respuestas.length ? "en-curso" : "pendiente";
};

const leerTrabajo = async (db: Db, equipoId: string, proyectoId: string) => {
  const [miembros, asignaciones, respuestas] = await Promise.all([
    db`select id, nombre, rol from equipo_miembros where equipo_id = ${equipoId} and archivado_at is null order by created_at, nombre`,
    db`select tarea_clave, miembro_id from equipo_asignaciones where equipo_id = ${equipoId} and proyecto_id = ${proyectoId}`,
    db`select r.tarea_clave, r.miembro_id, m.nombre, r.datos, r.estado, r.nota, r.entregada_at
       from equipo_respuestas r join equipo_miembros m on m.id = r.miembro_id
       where r.equipo_id = ${equipoId} and r.proyecto_id = ${proyectoId} order by r.entregada_at`,
  ]);
  return {
    miembros: miembros as unknown as Miembro[],
    asignado: new Map(asignaciones.map((x) => [x.tarea_clave as string, x.miembro_id as string])),
    respuestas,
  };
};

export const verProyecto = async (db: Db, p: Persona, equipoId: string, proyectoId: string) => {
  const a = await accesoEquipo(db, p, equipoId);
  if (!a) return undefined;
  const proyecto = await leerProyecto(db, a.id, proyectoId);
  if (!proyecto) return undefined;
  const { miembros, asignado, respuestas } = await leerTrabajo(db, a.id, proyecto.id);
  const tareas = proyecto.tareas.map((t) => {
    const aCargo = responsables(t, miembros, asignado.get(t.clave));
    const todas = respuestas.filter((r) => r.tarea_clave === t.clave);
    const visibles = a.rol === "lider" || t.modo === "una" ? todas : todas.filter((r) => r.miembro_id === a.miembroId);
    const mia = todas.find((r) => t.modo === "una" || r.miembro_id === a.miembroId);
    const meToca = aCargo.some((m) => m.id === a.miembroId);
    const { creadaPor, ...publica } = t;
    return {
      ...publica,
      // T3. Si la creó quien mira, sin mostrar el correo.
      creadaPorMi: Boolean(creadaPor) && creadaPor === p.email,
      estado: estadoDe(t, aCargo, todas),
      // Cuántas personas a cargo ya la dejaron lista. Es un conteo, no muestra respuestas.
      hechas: aCargo.filter((m) => todas.some((r) => r.estado === "lista" && (t.modo === "una" || r.miembro_id === m.id))).length,
      aCargo: aCargo.map((m) => ({ id: m.id, nombre: m.nombre })),
      asignada: asignado.get(t.clave),
      puedoEntregar: meToca && !a.vencido,
      puedoRevisar: a.rol === "lider" && t.revision && !a.vencido && todas.some((r) => r.estado === "en-revision"),
      meFalta: meToca && (!mia || mia.estado === "devuelta"),
      respuestas: visibles.map((r) => ({
        miembroId: r.miembro_id as string, nombre: r.nombre as string, datos: r.datos as Record<string, string>,
        estado: r.estado as Estado, nota: r.nota as string,
      })),
    };
  });
  // Las tareas van en orden. Lo siguiente es la primera que falta, si te toca a ti. Si le toca a otra persona,
  // esperas, salvo que tengas algo por revisar que alguien entregó antes de tiempo.
  // Una tarea con fecha (T1) no espera turno: si es tuya y falta, es lo siguiente, la de fecha más cercana primero.
  const enCurso = tareas.find((t) => t.estado !== "lista" && !t.vence);
  const meToca = (t: (typeof tareas)[number]) => t.puedoRevisar || (t.puedoEntregar && t.meFalta);
  const conFecha = tareas.filter((t) => t.vence && t.puedoEntregar && t.meFalta).sort((x, y) => x.vence!.localeCompare(y.vence!));
  const siguiente = enCurso && meToca(enCurso) ? enCurso : tareas.find((t) => t.puedoRevisar) ?? conFecha[0];
  return {
    id: proyecto.id, titulo: proyecto.titulo, intro: proyecto.intro, tareas,
    siguiente: siguiente?.clave,
    esperando: enCurso && enCurso !== siguiente ? enCurso.clave : undefined,
    progreso: { listas: tareas.filter((t) => t.estado === "lista").length, total: tareas.length },
  };
};

// Deja pasar a un miembro con acceso vigente a una tarea que existe en un proyecto de su equipo.
const abrirTarea = async (db: Db, p: Persona, equipoId: string, proyectoId: string, clave: unknown) => {
  const a = await accesoEquipo(db, p, equipoId);
  if (!a) return no("no-encontrado");
  const proyecto = await leerProyecto(db, a.id, proyectoId);
  const tarea = proyecto?.tareas.find((t) => t.clave === clave);
  if (!proyecto || !tarea) return no("no-encontrado");
  if (a.vencido) return no("vencido");
  return { ok: true as const, a, proyecto, tarea };
};

// El líder asigna una tarea compartida a una persona. Con null vuelve a ser de quien tenga el rol.
export const asignar = async (
  db: Db, p: Persona, equipoId: string, proyectoId: string, clave: unknown, miembroId: string | null,
): Promise<Resultado> => {
  const x = await abrirTarea(db, p, equipoId, proyectoId, clave);
  if (!x.ok) return x;
  if (x.a.rol !== "lider") return no("sin-permiso");
  if (x.tarea.modo !== "una") return no("datos");
  if (miembroId === null) {
    await db`delete from equipo_asignaciones where equipo_id = ${x.a.id} and proyecto_id = ${x.proyecto.id} and tarea_clave = ${x.tarea.clave}`;
    return { ok: true };
  }
  if (!ID.test(miembroId)) return no("datos");
  const f = await db`
    insert into equipo_asignaciones (equipo_id, proyecto_id, tarea_clave, miembro_id)
    select ${x.a.id}::uuid, ${x.proyecto.id}::uuid, ${x.tarea.clave}, id from equipo_miembros
    where id = ${miembroId} and equipo_id = ${x.a.id} and archivado_at is null
    on conflict (proyecto_id, tarea_clave) do update set miembro_id = excluded.miembro_id
    returning miembro_id`;
  return f.length ? { ok: true } : no("datos");
};

// Un enlace entregado: una dirección http o https, sin espacios.
const enlaceEntregado = (v: unknown) => {
  const e = texto(v, 500);
  return /^https?:\/\/[^\s]+$/i.test(e) ? e : "";
};

// Solo los campos de la plantilla, todos con algo escrito.
const limpiar = (t: Tarea, datos: unknown) => {
  const origen = (datos && typeof datos === "object" ? datos : {}) as Record<string, unknown>;
  const salida: Record<string, string> = {};
  for (const c of t.campos) {
    const v = c.tipo === "fecha" ? fecha(origen[c.clave]) : c.tipo === "enlace" ? enlaceEntregado(origen[c.clave]) : texto(origen[c.clave], MAX_TEXTO);
    if (!v) return undefined;
    salida[c.clave] = v;
  }
  return salida;
};

export const entregar = async (
  db: Db, p: Persona, equipoId: string, proyectoId: string, clave: unknown, datos: unknown,
): Promise<Resultado<{ estado: Estado }>> => {
  const x = await abrirTarea(db, p, equipoId, proyectoId, clave);
  if (!x.ok) return x;
  const { a, proyecto, tarea } = x;
  const { miembros, asignado } = await leerTrabajo(db, a.id, proyecto.id);
  if (!responsables(tarea, miembros, asignado.get(tarea.clave)).some((m) => m.id === a.miembroId)) return no("sin-permiso");
  const limpio = limpiar(tarea, datos);
  if (!limpio) return no("datos");
  const estado: Estado = tarea.revision ? "en-revision" : "lista";
  const json = JSON.stringify(limpio);
  // La respuesta y su evento se escriben en una sola instrucción, para que no quede una sin el otro.
  if (tarea.modo === "una") {
    await db`
      with r as (
        insert into equipo_respuestas (equipo_id, proyecto_id, tarea_clave, miembro_id, compartida, datos, estado)
        values (${a.id}, ${proyecto.id}, ${tarea.clave}, ${a.miembroId}, true, ${json}::jsonb, ${estado})
        on conflict (proyecto_id, tarea_clave) where compartida do update
          set miembro_id = excluded.miembro_id, datos = excluded.datos, estado = excluded.estado,
              nota = '', entregada_at = now(), revisada_at = null
        returning equipo_id, proyecto_id, tarea_clave, miembro_id)
      insert into equipo_eventos (equipo_id, proyecto_id, tarea_clave, miembro_id, tipo)
      select equipo_id, proyecto_id, tarea_clave, miembro_id, 'entregada' from r`;
  } else {
    await db`
      with r as (
        insert into equipo_respuestas (equipo_id, proyecto_id, tarea_clave, miembro_id, compartida, datos, estado)
        values (${a.id}, ${proyecto.id}, ${tarea.clave}, ${a.miembroId}, false, ${json}::jsonb, ${estado})
        on conflict (proyecto_id, tarea_clave, miembro_id) where not compartida do update
          set datos = excluded.datos, estado = excluded.estado, nota = '', entregada_at = now(), revisada_at = null
        returning equipo_id, proyecto_id, tarea_clave, miembro_id)
      insert into equipo_eventos (equipo_id, proyecto_id, tarea_clave, miembro_id, tipo)
      select equipo_id, proyecto_id, tarea_clave, miembro_id, 'entregada' from r`;
  }
  return { ok: true, estado };
};

// El líder aprueba o devuelve lo que está en revisión. Devolver pide decir por qué.
export const revisar = async (
  db: Db, p: Persona, equipoId: string, proyectoId: string, clave: unknown, decision: unknown, nota: unknown,
): Promise<Resultado> => {
  const x = await abrirTarea(db, p, equipoId, proyectoId, clave);
  if (!x.ok) return x;
  if (x.a.rol !== "lider") return no("sin-permiso");
  const motivo = texto(nota, MAX_TEXTO);
  if (decision !== "aprobar" && decision !== "devolver") return no("datos");
  if (decision === "devolver" && !motivo) return no("datos");
  const estado = decision === "aprobar" ? "lista" : "devuelta";
  const tipo = decision === "aprobar" ? "aprobada" : "devuelta";
  const f = await db`
    with r as (
      update equipo_respuestas set estado = ${estado}, nota = ${motivo}, revisada_at = now()
      where equipo_id = ${x.a.id} and proyecto_id = ${x.proyecto.id} and tarea_clave = ${x.tarea.clave} and estado = 'en-revision'
      returning equipo_id, proyecto_id, tarea_clave)
    insert into equipo_eventos (equipo_id, proyecto_id, tarea_clave, miembro_id, tipo)
    select equipo_id, proyecto_id, tarea_clave, ${x.a.miembroId}::uuid, ${tipo} from r
    returning id`;
  return f.length ? { ok: true } : no("datos");
};

// Panel de quien administra: cuántas tareas van, sin nombres de personas ni respuestas.
export const avanceDeEquipos = async (db: Db, p: Persona) => {
  if (!(await esAdmin(db, p))) return undefined;
  const equipos = await db`
    select id, nombre, to_char(acceso_hasta, 'YYYY-MM-DD') as hasta,
           (select count(*)::int from equipo_miembros m where m.equipo_id = e.id and m.archivado_at is null) as personas
    from equipos e where archivado_at is null order by created_at`;
  return Promise.all(equipos.map(async (e) => {
    const proyectos = await db`select id, plantilla_slug, titulo, tareas from equipo_proyectos where equipo_id = ${e.id} order by created_at`;
    return {
      id: e.id as string, nombre: e.nombre as string, hasta: e.hasta as string, personas: e.personas as number,
      proyectos: await Promise.all(proyectos.map(async (x) => {
        const { miembros, asignado, respuestas } = await leerTrabajo(db, e.id as string, x.id as string);
        const tareas = x.tareas as Tarea[];
        const listas = tareas.filter((t) => estadoDe(
          t, responsables(t, miembros, asignado.get(t.clave)), respuestas.filter((r) => r.tarea_clave === t.clave),
        ) === "lista").length;
        return { slug: x.plantilla_slug as string, titulo: x.titulo as string, listas, total: tareas.length };
      })),
    };
  }));
};

// Guías y sesiones del equipo: guías entregadas, talleres y reuniones. Las escribe quien administra.
export const TIPOS_SESION = { guia: "Guía", taller: "Taller", reunion: "Reunión" } as const;
export const MAX_RESUMEN = 1200, MAX_CONTENIDO = 20000;
export type TipoSesion = keyof typeof TIPOS_SESION;
const esTipo = (v: unknown): v is TipoSesion => typeof v === "string" && Object.hasOwn(TIPOS_SESION, v);
// Solo enlaces seguros: una página del mismo sitio (/presentaciones/...) o una dirección https.
const enlaceSesion = (v: unknown) => {
  const e = texto(v, 500);
  return e === "" || /^(https:\/\/[^\s]+|\/(?!\/)[^\s]*)$/.test(e) ? e : undefined;
};

// Crea una sesión, o la cambia si llega su id. Solo quien administra, y solo en un equipo activo.
export const guardarSesion = async (
  db: Db, p: Persona, equipoId: string,
  d: { id?: unknown; tipo: unknown; titulo: unknown; fecha?: unknown; hecha?: unknown; resumen?: unknown; enlace?: unknown; contenido?: unknown },
): Promise<Resultado<{ id: string }>> => {
  if (!(await esAdmin(db, p))) return no("sin-permiso");
  if (!ID.test(equipoId)) return no("datos");
  const titulo = texto(d.titulo, 160), resumen = texto(d.resumen, MAX_RESUMEN), enlace = enlaceSesion(d.enlace);
  // El texto completo de una guía (db/027). Se lee en /equipo/[equipo]/guia/[sesion].
  // Si no llega (un formulario viejo), al cambiar una sesión se conserva el que tenía.
  const contenido = d.contenido === undefined || d.contenido === null ? null : texto(d.contenido, MAX_CONTENIDO);
  const dia = d.fecha === undefined || d.fecha === null || d.fecha === "" ? null : fecha(d.fecha) || undefined;
  const hecha = d.hecha === true || d.hecha === "on" || d.hecha === "1";
  if (!esTipo(d.tipo) || !titulo || enlace === undefined || dia === undefined) return no("datos");
  const [e] = await db`select 1 from equipos where id = ${equipoId} and archivado_at is null`;
  if (!e) return no("no-encontrado");
  if (d.id !== undefined && d.id !== null && d.id !== "") {
    if (typeof d.id !== "string" || !ID.test(d.id)) return no("datos");
    const [f] = await db`
      update equipo_sesiones set tipo = ${d.tipo}, titulo = ${titulo}, fecha = ${dia}::date, hecha = ${hecha},
        resumen = ${resumen}, enlace = ${enlace}, contenido = coalesce(${contenido}::text, contenido), actualizada_at = now()
      where id = ${d.id} and equipo_id = ${equipoId} and archivado_at is null returning id`;
    return f ? { ok: true, id: f.id as string } : no("no-encontrado");
  }
  const [f] = await db`
    insert into equipo_sesiones (equipo_id, tipo, titulo, fecha, hecha, resumen, enlace, contenido)
    values (${equipoId}, ${d.tipo}, ${titulo}, ${dia}::date, ${hecha}, ${resumen}, ${enlace}, coalesce(${contenido}::text, '')) returning id`;
  return { ok: true, id: f.id as string };
};

export const archivarSesion = async (db: Db, p: Persona, equipoId: string, sesionId: string): Promise<Resultado> => {
  if (!(await esAdmin(db, p))) return no("sin-permiso");
  if (!ID.test(equipoId) || !ID.test(sesionId)) return no("datos");
  const f = await db`
    update equipo_sesiones set archivado_at = now()
    where id = ${sesionId} and equipo_id = ${equipoId} and archivado_at is null returning id`;
  return f.length ? { ok: true } : no("no-encontrado");
};

// Lo que falta va arriba, lo más próximo primero y lo que no tiene fecha al final. Lo hecho va debajo, lo más reciente primero.
// La ve cualquier miembro activo del equipo y quien administra. Un equipo ajeno responde igual que uno que no existe.
export const verSesiones = async (db: Db, p: Persona, equipoId: string) => {
  if (!ID.test(equipoId)) return undefined;
  const miembro = await accesoEquipo(db, p, equipoId);
  if (!miembro) {
    if (!(await esAdmin(db, p))) return undefined;
    const [e] = await db`select 1 from equipos where id = ${equipoId} and archivado_at is null`;
    if (!e) return undefined;
  }
  const f = await db`
    select id, tipo, titulo, to_char(fecha, 'YYYY-MM-DD') as fecha, hecha, resumen, enlace, contenido from equipo_sesiones
    where equipo_id = ${equipoId} and archivado_at is null
    order by hecha, case when hecha then null else fecha end asc nulls last, fecha desc nulls last, created_at`;
  return f.map((x) => ({
    id: x.id as string, tipo: x.tipo as TipoSesion, titulo: x.titulo as string, fecha: (x.fecha as string | null) ?? undefined,
    hecha: Boolean(x.hecha), resumen: x.resumen as string, enlace: x.enlace as string, contenido: (x.contenido as string) ?? "",
  }));
};

// Una guía con su texto completo. La lee cualquier miembro activo del equipo y quien administra.
export const verGuia = async (db: Db, p: Persona, equipoId: string, sesionId: string) => {
  if (!ID.test(sesionId)) return undefined;
  const lista = await verSesiones(db, p, equipoId);
  return lista?.find((s) => s.id === sesionId);
};
