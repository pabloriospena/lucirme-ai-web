// Guías y sesiones de un proyecto del portal (db/028, 19 dic 2026): guías entregadas, talleres y reuniones.
// Igual que las de /equipo (src/lib/equipos.ts), pero por proyecto. Las escribe quien administra.
// Las ve quien tiene acceso al proyecto, según acceso() de portal.ts. Nada se borra: se archiva.
import { acceso, enlaceValido, esAdmin, type Db, type Persona } from "./portal.ts";
import { MAX_CONTENIDO, MAX_RESUMEN, TIPOS_SESION, type TipoSesion } from "./equipos.ts";

export { MAX_CONTENIDO, MAX_RESUMEN, TIPOS_SESION, type TipoSesion };
export type Falla = "no-encontrado" | "sin-permiso" | "datos";
export type Resultado<T = {}> = ({ ok: true } & T) | { ok: false; error: Falla };
const no = (error: Falla) => ({ ok: false as const, error });

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const texto = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim().slice(0, max) : "");
const esTipo = (v: unknown): v is TipoSesion => typeof v === "string" && Object.hasOwn(TIPOS_SESION, v);
const esFecha = (v: unknown): v is string =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`))
  && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v);

// Crea una sesión, o la cambia si llega su id. Solo quien administra, y solo en un proyecto sin archivar.
export const guardarSesion = async (
  db: Db, p: Persona, proyectoId: string,
  d: { id?: unknown; tipo: unknown; titulo: unknown; fecha?: unknown; hecha?: unknown; resumen?: unknown; enlace?: unknown; contenido?: unknown },
): Promise<Resultado<{ id: string }>> => {
  if (!(await esAdmin(db, p))) return no("sin-permiso");
  if (!ID.test(proyectoId)) return no("datos");
  const titulo = texto(d.titulo, 160), resumen = texto(d.resumen, MAX_RESUMEN), enlace = texto(d.enlace, 500);
  // Si no llega el texto completo (un formulario viejo), al cambiar una sesión se conserva el que tenía.
  const contenido = d.contenido === undefined || d.contenido === null ? null : texto(d.contenido, MAX_CONTENIDO);
  const dia = d.fecha === undefined || d.fecha === null || d.fecha === "" ? null : esFecha(d.fecha) ? d.fecha : undefined;
  const hecha = d.hecha === true || d.hecha === "on" || d.hecha === "1";
  if (!esTipo(d.tipo) || !titulo || !enlaceValido(enlace) || dia === undefined) return no("datos");
  const [pr] = await db`
    select 1 from portal_proyectos pr join portal_clientes c on c.id = pr.cliente_id
    where pr.id = ${proyectoId} and pr.archivado_at is null and c.archivado_at is null`;
  if (!pr) return no("no-encontrado");
  if (d.id !== undefined && d.id !== null && d.id !== "") {
    if (typeof d.id !== "string" || !ID.test(d.id)) return no("datos");
    const [f] = await db`
      update portal_sesiones set tipo = ${d.tipo}, titulo = ${titulo}, fecha = ${dia}::date, hecha = ${hecha},
        resumen = ${resumen}, enlace = ${enlace}, contenido = coalesce(${contenido}::text, contenido), actualizada_at = now()
      where id = ${d.id} and proyecto_id = ${proyectoId} and archivado_at is null returning id`;
    return f ? { ok: true, id: f.id as string } : no("no-encontrado");
  }
  const [f] = await db`
    insert into portal_sesiones (proyecto_id, tipo, titulo, fecha, hecha, resumen, enlace, contenido)
    values (${proyectoId}, ${d.tipo}, ${titulo}, ${dia}::date, ${hecha}, ${resumen}, ${enlace}, coalesce(${contenido}::text, ''))
    returning id`;
  return { ok: true, id: f.id as string };
};

export const archivarSesion = async (db: Db, p: Persona, proyectoId: string, sesionId: string): Promise<Resultado> => {
  if (!(await esAdmin(db, p))) return no("sin-permiso");
  if (!ID.test(proyectoId) || !ID.test(sesionId)) return no("datos");
  const f = await db`
    update portal_sesiones set archivado_at = now()
    where id = ${sesionId} and proyecto_id = ${proyectoId} and archivado_at is null returning id`;
  return f.length ? { ok: true } : no("no-encontrado");
};

// Lo que falta va arriba, lo más próximo primero y lo que no tiene fecha al final. Lo hecho va debajo, lo más reciente primero.
// Un proyecto ajeno responde igual que uno que no existe.
export const verSesiones = async (db: Db, p: Persona, proyectoId: string) => {
  const a = await acceso(db, p, proyectoId);
  if (!a) return undefined;
  const f = await db`
    select id, tipo, titulo, to_char(fecha, 'YYYY-MM-DD') as fecha, hecha, resumen, enlace, contenido from portal_sesiones
    where proyecto_id = ${a.id} and archivado_at is null
    order by hecha, case when hecha then null else fecha end asc nulls last, fecha desc nulls last, created_at`;
  return f.map((x) => ({
    id: x.id as string, tipo: x.tipo as TipoSesion, titulo: x.titulo as string, fecha: (x.fecha as string | null) ?? undefined,
    hecha: Boolean(x.hecha), resumen: x.resumen as string, enlace: x.enlace as string, contenido: (x.contenido as string) ?? "",
  }));
};

// Una guía con su texto completo, para /portal/[proyecto]/guia/[sesion].
export const verGuia = async (db: Db, p: Persona, proyectoId: string, sesionId: string) => {
  if (!ID.test(sesionId)) return undefined;
  return (await verSesiones(db, p, proyectoId))?.find((s) => s.id === sesionId);
};
