// Ajustes de Pablo al plan de una empresa del plan Asíncrono (definición del 15 dic 2026, 3.5).
// Pablo los deja desde su consola en 72 horas; el administrador de la empresa los ve en su plan con Aceptar o Descartar.
// Aceptar cambia la iniciativa en el plan, aprobado o no. Los proyectos guiados que ya empezaron no se tocan.
// Pablo ve el plan solo en planes con acompañamiento (Asíncrono y En vivo), como dice la definición en la sección 4.
// Recibe la conexión como parámetro para poder probarse con una base local.
import { FASES, type Fase, type Iniciativa, type Plan } from "./empresas.ts";
import { accesoEquipo, type Resultado } from "./equipos.ts";
import { esAdmin, type Db, type Persona } from "./portal.ts";
import { PARAMETROS } from "../data/parametros.ts";

// T6 de los parámetros de Pablo (parametros.ts).
export const HORAS_REVISION = PARAMETROS.teams.horasAjusteAsincrono;
const no = (error: "no-encontrado" | "sin-permiso" | "vencido" | "datos") => ({ ok: false as const, error });
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const texto = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[ \t]+/g, " ").trim().slice(0, max) : "");
const esFase = (v: unknown): v is Fase => typeof v === "string" && Object.hasOwn(FASES, v);

export type Ajuste = {
  id: string; iniciativaId?: string; titulo?: string; como?: string; fase?: Fase; comentario: string; autor: string;
  estado: "pendiente" | "aceptado" | "descartado"; dia: string;
};
const fila = (x: any): Ajuste => ({
  id: x.id, iniciativaId: x.iniciativa_id ?? undefined, titulo: x.titulo ?? undefined, como: x.como ?? undefined,
  fase: x.fase ?? undefined, comentario: x.comentario, autor: x.autor, estado: x.estado, dia: x.dia,
});
const leerAjustes = async (db: Db, equipoId: string) => (await db`
  select id, iniciativa_id, titulo, como, fase, comentario, autor, estado,
    to_char(created_at at time zone 'America/Bogota', 'YYYY-MM-DD') as dia
  from equipo_plan_ajustes where equipo_id = ${equipoId} order by created_at`).map(fila);

// Cola de Pablo: empresas Asíncrono con plan armado, con la fecha límite de 72 horas desde que se armó.
export const planesPorRevisar = async (db: Db, p: Persona) => {
  if (!(await esAdmin(db, p))) return undefined;
  const f = await db`
    select e.id, e.nombre, pl.estado,
      to_char((pl.generado_at + make_interval(hours => ${HORAS_REVISION}::int)) at time zone 'America/Bogota', 'YYYY-MM-DD"T"HH24:MI') as limite,
      (select count(*)::int from equipo_plan_ajustes a where a.equipo_id = e.id) as ajustes,
      (select count(*)::int from equipo_plan_ajustes a where a.equipo_id = e.id and a.estado = 'pendiente') as pendientes
    from equipo_empresas x join equipos e on e.id = x.equipo_id join equipo_planes pl on pl.equipo_id = x.equipo_id
    where x.plan = 'asincrono' and e.archivado_at is null order by pl.generado_at`;
  return f.map((x) => ({
    id: x.id as string, nombre: x.nombre as string, aprobado: x.estado === "aprobado", limite: x.limite as string,
    ajustes: x.ajustes as number, pendientes: x.pendientes as number,
  }));
};

// El plan de una empresa con acompañamiento, para la consola de Pablo.
export const planParaAdmin = async (db: Db, p: Persona, equipoId: string) => {
  if (!(await esAdmin(db, p)) || !ID.test(equipoId)) return undefined;
  const [f] = await db`
    select e.nombre, x.plan, pl.datos, pl.estado from equipo_empresas x join equipos e on e.id = x.equipo_id
    join equipo_planes pl on pl.equipo_id = x.equipo_id where x.equipo_id = ${equipoId} and e.archivado_at is null`;
  if (!f || (f.plan !== "asincrono" && f.plan !== "en-vivo")) return undefined;
  return {
    id: equipoId, nombre: f.nombre as string, planTeams: f.plan as "asincrono" | "en-vivo", plan: f.datos as Plan,
    aprobado: f.estado === "aprobado", ajustes: await leerAjustes(db, equipoId),
  };
};

export const sugerirAjuste = async (
  db: Db, p: Persona, equipoId: string, d: { iniciativa?: unknown; titulo?: unknown; como?: unknown; fase?: unknown; comentario: unknown },
): Promise<Resultado> => {
  const x = await planParaAdmin(db, p, equipoId);
  if (!x) return no("no-encontrado");
  const comentario = texto(d.comentario, 600);
  const iniciativa = typeof d.iniciativa === "string" && d.iniciativa ? d.iniciativa : undefined;
  const actual = iniciativa ? x.plan.iniciativas.find((i) => i.id === iniciativa) : undefined;
  if (!comentario || (iniciativa && !actual)) return no("datos");
  // Solo se guarda lo que cambia respecto a la iniciativa de hoy.
  const titulo = actual ? texto(d.titulo, 140) : "", como = actual ? texto(d.como, 800) : "";
  const fase = actual && esFase(d.fase) && d.fase !== actual.fase ? d.fase : null;
  await db`
    insert into equipo_plan_ajustes (equipo_id, iniciativa_id, titulo, como, fase, comentario)
    values (${equipoId}, ${iniciativa ?? null}, ${titulo && titulo !== actual?.titulo ? titulo : null},
      ${como && como !== actual?.como ? como : null}, ${fase}, ${comentario})`;
  return { ok: true };
};

// Lo que ve el administrador en su plan: los ajustes de Pablo, con los pendientes primero.
export const ajustesDe = async (db: Db, p: Persona, equipoId: string) => {
  const a = await accesoEquipo(db, p, equipoId);
  if (!a || a.rol !== "lider") return undefined;
  const todos = await leerAjustes(db, a.id);
  return [...todos.filter((x) => x.estado === "pendiente"), ...todos.filter((x) => x.estado !== "pendiente")];
};

export const aplicarAjuste = (plan: Plan, x: Ajuste): Plan | undefined => {
  if (!x.iniciativaId) return plan;
  const i = plan.iniciativas.find((y) => y.id === x.iniciativaId);
  if (!i) return undefined;
  const cambio: Partial<Iniciativa> = {};
  if (x.titulo) cambio.titulo = x.titulo;
  if (x.como) cambio.como = x.como;
  if (x.fase) cambio.fase = x.fase;
  Object.assign(i, cambio);
  return plan;
};

export const resolverAjuste = async (db: Db, p: Persona, equipoId: string, ajusteId: string, decision: unknown): Promise<Resultado> => {
  const a = await accesoEquipo(db, p, equipoId);
  if (!a || a.rol !== "lider") return no("no-encontrado");
  if (a.vencido) return no("vencido");
  if (!ID.test(ajusteId) || (decision !== "aceptar" && decision !== "descartar")) return no("datos");
  const x = (await leerAjustes(db, a.id)).find((y) => y.id === ajusteId && y.estado === "pendiente");
  if (!x) return no("no-encontrado");
  if (decision === "aceptar") {
    const [f] = await db`select datos from equipo_planes where equipo_id = ${a.id}`;
    const nuevo = f ? aplicarAjuste(structuredClone(f.datos as Plan), x) : undefined;
    if (!nuevo) return no("datos");
    await db`update equipo_planes set datos = ${JSON.stringify(nuevo)}::jsonb, actualizado_at = now() where equipo_id = ${a.id}`;
  }
  await db`update equipo_plan_ajustes set estado = ${decision === "aceptar" ? "aceptado" : "descartado"}, resuelto_at = now()
    where id = ${ajusteId} and equipo_id = ${a.id} and estado = 'pendiente'`;
  return { ok: true };
};
