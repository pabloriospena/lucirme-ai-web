// LuciRMe Teams para empresas, corte D (definición del 15 dic 2026, 3.8 Día a día; plan de pymes, fase 1 puntos 4 y 5).
// Evidencia en menos de un minuto: qué hizo, antes y después, minutos ahorrados por semana, mejora de 1 a 5 y un enlace opcional.
// La valida el líder, o el líder del área de quien la subió. La IA nunca valida ni califica a nadie (definición, sección 8).
// Lectura de la semana del líder: horas recuperadas, quién está quieto y por qué, y una sola acción. Se arma con reglas, sin IA,
// porque los datos de la empresa no pasan por un asistente de IA hasta que Pablo y el asesor legal lo definan (plan de pymes, choque 8).
// Recibe la conexión como parámetro para poder probarse con una base local.
import { AREAS, type Area } from "../data/empresas-teams.ts";
import { accesoEquipo, type Resultado, type Rol } from "./equipos.ts";
import type { Db, Persona } from "./portal.ts";

export const MAX_QUE = 500;
export const MAX_ANTES = 300;
export const MAX_MINUTOS = 2400;
const DIAS_QUIETA = 14;
const SEMANAS_POR_MES = 52 / 12;

const no = (error: "no-encontrado" | "sin-permiso" | "vencido" | "datos") => ({ ok: false as const, error });
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const texto = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const entero = (v: unknown, min: number, max: number) => {
  const n = typeof v === "number" ? v : typeof v === "string" && /^\d{1,5}$/.test(v.trim()) ? Number(v.trim()) : NaN;
  return Number.isInteger(n) && n >= min && n <= max ? n : undefined;
};
const enlaceValido = (v: unknown) => {
  const s = texto(v, 500);
  if (!s) return null;
  try { return new URL(s).protocol === "https:" ? s : undefined; } catch { return undefined; }
};

// El lunes de la semana de una fecha, en Bogotá. Así el caso de la semana es uno por semana.
export const lunesDe = (ahora = new Date()) => {
  const d = new Date(`${new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(ahora)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
};
export const horasAlMes = (minutosSemana: number) => Math.round((minutosSemana * SEMANAS_POR_MES) / 60);

const miembro = async (db: Db, p: Persona, equipoId: string) => {
  const a = await accesoEquipo(db, p, equipoId);
  if (!a) return undefined;
  const [m] = await db`select area from equipo_miembros where id = ${a.miembroId}`;
  return { ...a, area: (m?.area ?? undefined) as Area | undefined };
};
type Miembro = NonNullable<Awaited<ReturnType<typeof miembro>>>;

// Quién revisa una evidencia: el líder la de cualquiera, el líder de área la de su área. Nadie la propia.
const revisa = (m: Miembro, ev: { miembro_id: string; area: string | null }) =>
  ev.miembro_id !== m.miembroId && (m.rol === "lider" || (m.rol === "lider-area" && Boolean(m.area) && ev.area === m.area));

const limpiar = (d: Record<string, unknown>) => {
  const que = texto(d.que, MAX_QUE), antes = texto(d.antesDespues, MAX_ANTES);
  const minutos = entero(d.minutos, 0, MAX_MINUTOS), mejora = entero(d.mejora, 1, 5), enlace = enlaceValido(d.enlace);
  if (!que || !antes || minutos === undefined || mejora === undefined || enlace === undefined) return undefined;
  return { que, antes, minutos, mejora, enlace };
};

// Subir una evidencia. La del líder queda validada de una vez, porque no hay nadie arriba que la revise.
export const subirEvidencia = async (db: Db, p: Persona, equipoId: string, d: Record<string, unknown>): Promise<Resultado<{ id: string }>> => {
  const m = await miembro(db, p, equipoId);
  if (!m) return no("no-encontrado");
  if (m.vencido) return no("vencido");
  const x = limpiar(d);
  if (!x) return no("datos");
  const estado = m.rol === "lider" ? "validada" : "por-revisar";
  const [f] = await db`
    insert into equipo_evidencias (equipo_id, miembro_id, area, que, antes_despues, minutos, mejora, enlace, estado, revisada_por, revisada_at)
    values (${m.id}, ${m.miembroId}, ${m.area ?? null}, ${x.que}, ${x.antes}, ${x.minutos}, ${x.mejora}, ${x.enlace}, ${estado},
      ${estado === "validada" ? m.miembroId : null}, ${estado === "validada" ? new Date().toISOString() : null})
    returning id`;
  return { ok: true, id: f.id as string };
};

// Corregir una evidencia devuelta: vuelve a revisión con lo nuevo.
export const corregirEvidencia = async (db: Db, p: Persona, equipoId: string, id: string, d: Record<string, unknown>): Promise<Resultado> => {
  const m = await miembro(db, p, equipoId);
  if (!m) return no("no-encontrado");
  if (m.vencido) return no("vencido");
  const x = limpiar(d);
  if (!ID.test(id) || !x) return no("datos");
  const f = await db`
    update equipo_evidencias set que = ${x.que}, antes_despues = ${x.antes}, minutos = ${x.minutos}, mejora = ${x.mejora},
      enlace = ${x.enlace}, estado = 'por-revisar', nota = '', actualizada_at = now()
    where id = ${id} and equipo_id = ${m.id} and miembro_id = ${m.miembroId} and estado = 'devuelta' returning id`;
  return f.length ? { ok: true } : no("datos");
};

export const revisarEvidencia = async (
  db: Db, p: Persona, equipoId: string, id: string, decision: unknown, nota: unknown,
): Promise<Resultado> => {
  const m = await miembro(db, p, equipoId);
  if (!m) return no("no-encontrado");
  if (m.vencido) return no("vencido");
  if (!ID.test(id) || (decision !== "validar" && decision !== "devolver")) return no("datos");
  const motivo = texto(nota, 500);
  if (decision === "devolver" && !motivo) return no("datos");
  const [ev] = await db`select miembro_id, area from equipo_evidencias where id = ${id} and equipo_id = ${m.id} and estado = 'por-revisar'`;
  if (!ev) return no("no-encontrado");
  if (!revisa(m, ev)) return no("sin-permiso");
  await db`
    update equipo_evidencias set estado = ${decision === "validar" ? "validada" : "devuelta"}, nota = ${motivo},
      revisada_por = ${m.miembroId}, revisada_at = now(), actualizada_at = now()
    where id = ${id} and equipo_id = ${m.id} and estado = 'por-revisar'`;
  return { ok: true };
};

// Caso de la semana: una evidencia validada que ve todo el equipo. Elegir otra en la misma semana la reemplaza.
export const elegirCaso = async (db: Db, p: Persona, equipoId: string, id: string, hoy = new Date()): Promise<Resultado> => {
  const m = await miembro(db, p, equipoId);
  if (!m) return no("no-encontrado");
  if (m.vencido) return no("vencido");
  if (!ID.test(id)) return no("datos");
  if (m.rol !== "lider" && m.rol !== "lider-area") return no("sin-permiso");
  const [ev] = await db`select miembro_id, area from equipo_evidencias where id = ${id} and equipo_id = ${m.id} and estado = 'validada'`;
  if (!ev) return no("no-encontrado");
  if (m.rol === "lider-area" && (!m.area || ev.area !== m.area)) return no("sin-permiso");
  const semana = lunesDe(hoy);
  await db`update equipo_evidencias set caso_semana = null where equipo_id = ${m.id} and caso_semana = ${semana}::date`;
  await db`update equipo_evidencias set caso_semana = ${semana}::date where id = ${id} and equipo_id = ${m.id}`;
  return { ok: true };
};

const fila = (x: any) => ({
  id: x.id as string, autor: x.autor as string, miembroId: x.miembro_id as string, area: (x.area ?? undefined) as Area | undefined,
  que: x.que as string, antesDespues: x.antes_despues as string, minutos: x.minutos as number, mejora: x.mejora as number,
  enlace: (x.enlace ?? undefined) as string | undefined, estado: x.estado as "por-revisar" | "validada" | "devuelta", nota: x.nota as string,
  dia: x.dia as string, caso: Boolean(x.es_caso),
});
export type Evidencia = ReturnType<typeof fila>;

// Lo que ve cada persona: las suyas, el caso de la semana y, si revisa, lo que le toca y lo validado de su alcance.
export const verEvidencias = async (db: Db, p: Persona, equipoId: string, hoy = new Date()) => {
  const m = await miembro(db, p, equipoId);
  if (!m) return undefined;
  const semana = lunesDe(hoy);
  const todas = (await db`
    select e.id, e.miembro_id, e.area, e.que, e.antes_despues, e.minutos, e.mejora, e.enlace, e.estado, e.nota,
      to_char(e.created_at at time zone 'America/Bogota', 'YYYY-MM-DD') as dia, e.caso_semana = ${semana}::date as es_caso, x.nombre as autor
    from equipo_evidencias e join equipo_miembros x on x.id = e.miembro_id and x.equipo_id = e.equipo_id
    where e.equipo_id = ${m.id} order by e.created_at desc limit 300`).map(fila);
  const alcance = (e: Evidencia) => m.rol === "lider" || (m.rol === "lider-area" && Boolean(m.area) && e.area === m.area);
  const revisor = m.rol === "lider" || m.rol === "lider-area";
  return {
    rol: m.rol as Rol, area: m.area, puede: !m.vencido, revisor,
    mias: todas.filter((e) => e.miembroId === m.miembroId).slice(0, 10),
    porRevisar: revisor ? todas.filter((e) => e.estado === "por-revisar" && revisa(m, { miembro_id: e.miembroId, area: e.area ?? null })) : [],
    validadas: revisor ? todas.filter((e) => e.estado === "validada" && alcance(e)).slice(0, 20) : [],
    caso: todas.find((e) => e.caso),
  };
};

export type Quieta = { id: string; nombre: string; motivo: "no-entro" | "sin-entrar-14" | "sin-evidencia" };

// Lectura de la semana del líder. Horas al mes: los minutos por semana de lo validado, llevados a un mes. Es lo que declara cada persona.
export const lecturaSemana = async (db: Db, p: Persona, equipoId: string) => {
  const m = await miembro(db, p, equipoId);
  if (!m || m.rol !== "lider") return undefined;
  const personas = await db`
    select x.id, x.nombre, x.rol, x.area, x.primer_ingreso_at is not null as entro,
      coalesce(x.ultimo_ingreso_at < now() - make_interval(days => ${DIAS_QUIETA}::int), false) as quieta,
      exists (select 1 from equipo_evidencias e where e.equipo_id = x.equipo_id and e.miembro_id = x.id) as subio
    from equipo_miembros x where x.equipo_id = ${m.id} and x.archivado_at is null order by x.created_at, x.nombre`;
  const [t] = await db`
    select coalesce(sum(minutos) filter (where estado = 'validada'), 0)::int as minutos,
      count(*) filter (where estado = 'validada' and created_at >= date_trunc('month', now() at time zone 'America/Bogota') at time zone 'America/Bogota')::int as validadas_mes,
      count(*) filter (where estado = 'por-revisar')::int as por_revisar,
      count(*) filter (where caso_semana = ${lunesDe()}::date)::int as caso
    from equipo_evidencias where equipo_id = ${m.id}`;
  const areas = await db`
    select area, count(*) filter (where estado = 'validada')::int as validadas, coalesce(sum(minutos) filter (where estado = 'validada'), 0)::int as minutos
    from equipo_evidencias where equipo_id = ${m.id} and area is not null group by area`;
  const quietas: Quieta[] = personas.filter((x) => x.id !== m.miembroId).flatMap((x): Quieta[] =>
    !x.entro ? [{ id: x.id, nombre: x.nombre, motivo: "no-entro" }]
      : x.quieta ? [{ id: x.id, nombre: x.nombre, motivo: "sin-entrar-14" }]
      : !x.subio ? [{ id: x.id, nombre: x.nombre, motivo: "sin-evidencia" }] : []);
  const porArea = AREAS.map((a) => {
    const n = personas.filter((x) => x.area === a.clave).length;
    const z = areas.find((y) => y.area === a.clave);
    return { area: a.clave, nombre: a.nombre, personas: n, validadas: (z?.validadas ?? 0) as number, horas: horasAlMes((z?.minutos ?? 0) as number) };
  }).filter((a) => a.personas > 0 || a.validadas > 0);
  // Una sola acción para hoy, en este orden: revisar lo pendiente, mover a quien no entró, preguntar a quien se quedó, elegir el caso.
  const nombre = (q?: Quieta) => q?.nombre ?? "";
  const accion =
    t.por_revisar > 0 ? { tipo: "revisar" as const, texto: t.por_revisar === 1 ? "Revisa la evidencia que espera tu validación." : `Revisa las ${t.por_revisar} evidencias que esperan tu validación.` }
    : quietas.some((q) => q.motivo === "no-entro") ? { tipo: "invitar" as const, texto: `Escríbele a ${nombre(quietas.find((q) => q.motivo === "no-entro"))} para que entre con su correo.` }
    : quietas.some((q) => q.motivo === "sin-entrar-14") ? { tipo: "preguntar" as const, texto: `Pregúntale a ${nombre(quietas.find((q) => q.motivo === "sin-entrar-14"))} qué le impide avanzar.` }
    : quietas.some((q) => q.motivo === "sin-evidencia") ? { tipo: "evidencia" as const, texto: `Ayuda a ${nombre(quietas.find((q) => q.motivo === "sin-evidencia"))} a subir su primera evidencia.` }
    : t.validadas_mes > 0 && t.caso === 0 ? { tipo: "caso" as const, texto: "Elige el caso de la semana para que todo el equipo lo vea." }
    : { tipo: "subir" as const, texto: "Sube una evidencia tuya. El equipo sigue el ejemplo." };
  return {
    horas: horasAlMes(t.minutos as number), validadasMes: t.validadas_mes as number, porRevisar: t.por_revisar as number,
    quietas, porArea, accion,
    // Para la lectura del lienzo Equipos rediseño: cuántas personas hay y cuántas ya subieron al menos una evidencia.
    personas: personas.length, subieron: personas.filter((x) => x.subio).length,
  };
};
