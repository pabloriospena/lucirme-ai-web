// LuciRMe Teams para empresas, corte A. Una empresa crea su equipo sola, cuenta qué le quita tiempo
// y recibe un plan armado con IA que el líder revisa y aprueba. Sin cobro todavía.
// Reglas, las mismas de equipos.ts:
// 1. Solo el líder del equipo lee y escribe la bienvenida y el plan. Lo ajeno responde igual que lo inexistente.
// 2. Quien administra ve el estado de cada empresa, nunca lo que escribió.
// 3. Con el acceso vencido se puede leer y no escribir.
// 4. Mientras la empresa está en prueba no suma personas. Pablo la activa a mano.
// Recibe la conexión como parámetro para poder probarse con una base local.
import { AREAS, CONECTORES, type Area } from "../data/empresas-teams.ts";
import { PARAMETROS } from "../data/parametros.ts";
import { accesoEquipo, iniciarProyecto, type Resultado } from "./equipos.ts";
import { esAdmin, type Db, type Persona } from "./portal.ts";

export const PLANES_TEAMS = { autonomo: "Autónomo", asincrono: "Asíncrono", "en-vivo": "En vivo" } as const;
export type PlanTeams = keyof typeof PLANES_TEAMS;

export const SECTORES = {
  comercial: "Comercial y servicios", ecommerce: "E-commerce y retail", agencia: "Agencia y consultoría",
  industria: "Industria", salud: "Salud", educacion: "Educación", otro: "Otro",
} as const;
export type Sector = keyof typeof SECTORES;

export const IAS = { chatgpt: "ChatGPT", claude: "Claude", gemini: "Gemini", copilot: "Copilot", ninguna: "Ninguna todavía" } as const;
export type Ia = keyof typeof IAS;
export const PLANES_IA = { gratis: "Gratis", individual: "Individual de pago", equipo: "Team o Enterprise", "no-se": "No sé" } as const;
export type PlanIa = keyof typeof PLANES_IA;

export const FASES = { exploracion: "Exploración", piloto: "Piloto", adopcion: "Adopción", optimizacion: "Optimización" } as const;
export type Fase = keyof typeof FASES;
export const ORDEN_FASES = Object.keys(FASES) as Fase[];

export const PAISES = [
  "Colombia", "México", "Perú", "Chile", "Ecuador", "Argentina", "Panamá", "Costa Rica", "Guatemala",
  "República Dominicana", "Uruguay", "Paraguay", "Bolivia", "Venezuela", "España", "Estados Unidos", "Otro",
];

export const MAX_EMPRESAS_POR_CORREO = 3;
// Topes de los parámetros de Pablo (parametros.ts): T7, regeneraciones por plan, y T5, iniciativas por plan.
export const MAX_REGENERACIONES = PARAMETROS.teams.regeneracionesPorPlan;
export const MAX_INICIATIVAS = PARAMETROS.teams.maxIniciativas;
// Días de prueba mientras Pablo activa el plan. Con el pago (corte C) esto lo pone el periodo pagado.
export const DIAS_PRUEBA = 30;

export interface Onboarding {
  sector?: Sector; queHace?: string; web?: string;
  ia?: Ia; planIa?: PlanIa; herramientas?: string[];
  tareas?: Partial<Record<Area, string>>;
  meta?: string; lideres?: Partial<Record<Area, { nombre: string; correo: string }>>;
  /** Camino gratis desde el que llegó la empresa. */
  camino?: string;
}

export interface Iniciativa {
  id: string; area: Area; titulo: string; tarea: string; tiempoHoy: string; como: string; fase: Fase;
}
export interface Plan {
  contexto: string;
  iniciativas: Iniciativa[];
  fases: Fase[];
  proyectos: { slug: string; fase: Fase; por: string }[];
  conectores: { clave: string; por: string }[];
  primeraVictoria: string;
}

const no = (error: "no-encontrado" | "sin-permiso" | "vencido" | "datos") => ({ ok: false as const, error });
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const AREA_CLAVES = AREAS.map((a) => a.clave);

// Texto limpio y con tope. Los saltos de línea del formulario llegan como dos caracteres.
export const texto = (v: unknown, max = 120) => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim().slice(0, max) : "");
const una = <T extends string>(v: unknown, opciones: Record<T, string>): T | undefined =>
  typeof v === "string" && Object.hasOwn(opciones, v) ? (v as T) : undefined;
export const esArea = (v: unknown): v is Area => typeof v === "string" && (AREA_CLAVES as string[]).includes(v);
export const esFase = (v: unknown): v is Fase => typeof v === "string" && Object.hasOwn(FASES, v);
const lista = (v: unknown) => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);
const web = (v: unknown) => {
  const w = texto(v, 200);
  if (!w) return "";
  const conProtocolo = /^https?:\/\//i.test(w) ? w : `https://${w}`;
  try {
    const u = new URL(conProtocolo);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href.slice(0, 200) : "";
  } catch { return ""; }
};

// Crea la empresa: su equipo, a la persona como líder y la bienvenida vacía, en una sola instrucción.
export const crearEmpresa = async (
  db: Db, p: Persona,
  d: { empresa: unknown; nombre: unknown; cargo: unknown; personas: unknown; pais: unknown; plan?: unknown; camino?: unknown },
): Promise<Resultado<{ id: string }>> => {
  const empresa = texto(d.empresa), nombre = texto(d.nombre), cargo = texto(d.cargo);
  const personas = Number.parseInt(String(d.personas ?? ""), 10);
  const pais = PAISES.includes(texto(d.pais, 60)) ? texto(d.pais, 60) : "";
  const plan = d.plan === "" || d.plan === undefined || d.plan === null ? null : una(d.plan, PLANES_TEAMS);
  if (!empresa || !nombre || !pais || !Number.isInteger(personas) || personas < 1 || personas > 5000 || plan === undefined) return no("datos");
  if (!CORREO.test(p.email)) return no("datos");
  // El camino desde el que llegó (Hazlo con tu equipo) queda con lo que cuenta la empresa.
  const camino = texto(d.camino, 120);
  const inicio = JSON.stringify(camino ? { camino } : {});
  const [c] = await db`select count(*)::int as n from equipo_empresas where creada_por = ${p.email}`;
  if ((c?.n ?? 0) >= MAX_EMPRESAS_POR_CORREO) return no("sin-permiso");
  const [f] = await db`
    with e as (
      insert into equipos (nombre, acceso_hasta)
      values (${empresa}, (now() at time zone 'America/Bogota')::date + ${DIAS_PRUEBA}::int) returning id),
    m as (insert into equipo_miembros (equipo_id, email, nombre, rol) select id, ${p.email}, ${nombre}, 'lider' from e),
    x as (
      insert into equipo_empresas (equipo_id, creada_por, cargo, personas, pais, plan)
      select id, ${p.email}, ${cargo}, ${personas}, ${pais}, ${plan} from e)
    insert into equipo_onboarding (equipo_id, datos) select id, ${inicio}::jsonb from e returning equipo_id`;
  return { ok: true, id: f.equipo_id as string };
};

const leerEmpresa = async (db: Db, equipoId: string) => {
  const [f] = await db`
    select x.cargo, x.personas, x.pais, x.plan, x.estado, o.datos, o.bloque, o.terminado_at,
           p.datos as plan_datos, p.origen, p.estado as plan_estado, p.regeneraciones,
           to_char(p.aprobado_at at time zone 'America/Bogota', 'YYYY-MM-DD') as aprobado_at
    from equipo_empresas x
    left join equipo_onboarding o on o.equipo_id = x.equipo_id
    left join equipo_planes p on p.equipo_id = x.equipo_id
    where x.equipo_id = ${equipoId}`;
  return f;
};

// La empresa vista por su líder. Otro rol, o un equipo creado a mano, responde undefined.
export const verEmpresa = async (db: Db, p: Persona, equipoId: string) => {
  const a = await accesoEquipo(db, p, equipoId);
  if (!a || a.rol !== "lider") return undefined;
  const f = await leerEmpresa(db, a.id);
  if (!f) return undefined;
  return {
    id: a.id, nombre: a.nombre, hasta: a.hasta, vencido: a.vencido,
    cargo: f.cargo as string, personas: f.personas as number, pais: f.pais as string,
    plan: (f.plan ?? undefined) as PlanTeams | undefined, estado: f.estado as "prueba" | "activa",
    onboarding: (f.datos ?? {}) as Onboarding, bloque: (f.bloque ?? 1) as number, terminado: Boolean(f.terminado_at),
    planIa: f.plan_datos
      ? {
        datos: f.plan_datos as Plan, origen: f.origen as "ia" | "base", estado: f.plan_estado as "borrador" | "aprobado",
        regeneraciones: f.regeneraciones as number, aprobadoAt: (f.aprobado_at ?? undefined) as string | undefined,
      }
      : undefined,
  };
};
export type Empresa = NonNullable<Awaited<ReturnType<typeof verEmpresa>>>;

// Estado de la empresa para cualquier miembro: sirve para avisar en el inicio y en personas. No muestra datos.
export const estadoEmpresa = async (db: Db, equipoId: string) => {
  if (!ID.test(equipoId)) return undefined;
  const [f] = await db`
    select x.estado, x.plan, o.terminado_at is not null as terminado, p.estado as plan_estado
    from equipo_empresas x left join equipo_onboarding o on o.equipo_id = x.equipo_id
    left join equipo_planes p on p.equipo_id = x.equipo_id where x.equipo_id = ${equipoId}`;
  if (!f) return undefined;
  return {
    estado: f.estado as "prueba" | "activa", plan: (f.plan ?? undefined) as PlanTeams | undefined,
    terminado: Boolean(f.terminado), planEstado: (f.plan_estado ?? undefined) as "borrador" | "aprobado" | undefined,
  };
};

// Lo que se puede escribir en cada bloque de la bienvenida. Lo que no está en la lista se descarta.
// El bloque 4 (documentos) está cerrado hasta que el asesor legal valide el texto de autorización.
export const limpiarBloque = (n: number, f: Record<string, unknown>): Partial<Onboarding> | undefined => {
  if (n === 1) {
    const sector = una(f.sector, SECTORES), queHace = texto(f.queHace, 300);
    if (!sector || !queHace) return undefined;
    return { sector, queHace, web: web(f.web) };
  }
  if (n === 2) {
    const herramientas = lista(f.herramientas).filter((h): h is string => typeof h === "string" && CONECTORES.some((c) => c.clave === h));
    return { ia: una(f.ia, IAS), planIa: una(f.planIa, PLANES_IA), herramientas: [...new Set(herramientas)] };
  }
  if (n === 3) {
    const tareas: Partial<Record<Area, string>> = {};
    for (const a of AREA_CLAVES) {
      const t = texto(f[`tarea_${a}`], 600);
      if (t) tareas[a] = t;
    }
    return { tareas };
  }
  if (n === 4) return {};
  if (n === 5) {
    const lideres: Partial<Record<Area, { nombre: string; correo: string }>> = {};
    for (const a of AREA_CLAVES) {
      const nombre = texto(f[`lider_nombre_${a}`]), correo = texto(f[`lider_correo_${a}`], 160).toLowerCase();
      if (correo && !CORREO.test(correo)) return undefined;
      if (nombre || correo) lideres[a] = { nombre, correo };
    }
    return { meta: texto(f.meta, 300), lideres };
  }
  return undefined;
};

const lider = async (db: Db, p: Persona, equipoId: string) => {
  const a = await accesoEquipo(db, p, equipoId);
  if (!a || a.rol !== "lider") return no("no-encontrado");
  const [x] = await db`select 1 from equipo_empresas where equipo_id = ${a.id}`;
  if (!x) return no("no-encontrado");
  return a.vencido ? no("vencido") : { ok: true as const, a };
};

// Guarda un bloque. saltar solo vale del 2 al 5. El plan aprobado cierra la bienvenida.
export const guardarBloque = async (
  db: Db, p: Persona, equipoId: string, n: number, f: Record<string, unknown>, saltar = false,
): Promise<Resultado<{ siguiente: number }>> => {
  const l = await lider(db, p, equipoId);
  if (!l.ok) return l;
  if (!Number.isInteger(n) || n < 1 || n > 5 || (saltar && n === 1)) return no("datos");
  const limpio = saltar ? {} : limpiarBloque(n, f);
  if (!limpio) return no("datos");
  const siguiente = n + 1;
  const r = await db`
    update equipo_onboarding o set datos = o.datos || ${JSON.stringify(limpio)}::jsonb,
      bloque = greatest(o.bloque, ${siguiente}::int), actualizado_at = now(),
      terminado_at = case when ${siguiente}::int > 5 then coalesce(o.terminado_at, now()) else o.terminado_at end
    where o.equipo_id = ${l.a.id} and (o.bloque > 1 or ${n}::int = 1)
      and not exists (select 1 from equipo_planes p where p.equipo_id = o.equipo_id and p.estado = 'aprobado')
    returning o.bloque`;
  return r.length ? { ok: true, siguiente } : no("datos");
};

// Lo que necesita la IA para armar el plan: lo que contó la empresa y las plantillas publicadas de la biblioteca.
export interface Contexto {
  empresa: { nombre: string; personas: number; pais: string; plan?: PlanTeams };
  onboarding: Onboarding;
  plantillas: { slug: string; titulo: string; intro: string }[];
}
export type Armado = { plan: Plan; origen: "ia" | "base"; modelo: string };

const contextoDe = async (db: Db, equipoId: string, nombre: string): Promise<Contexto> => {
  const [f] = await db`
    select x.personas, x.pais, x.plan, o.datos from equipo_empresas x join equipo_onboarding o on o.equipo_id = x.equipo_id
    where x.equipo_id = ${equipoId}`;
  const plantillas = await db`select slug, titulo, intro from equipo_plantillas where publicada order by slug`;
  return {
    empresa: { nombre, personas: f.personas as number, pais: f.pais as string, plan: (f.plan ?? undefined) as PlanTeams | undefined },
    onboarding: (f.datos ?? {}) as Onboarding,
    plantillas: plantillas.map((x) => ({ slug: x.slug as string, titulo: x.titulo as string, intro: x.intro as string })),
  };
};

// Arma el plan con la función que llega (Gemini o una de prueba) y lo guarda como borrador.
// La primera vez no cuenta. Volver a armarlo todo cuenta como una regeneración. Un plan aprobado no se toca.
export const armarPlan = async (
  db: Db, p: Persona, equipoId: string, armar: (c: Contexto) => Promise<Armado>,
): Promise<Resultado<{ origen: "ia" | "base" }>> => {
  const l = await lider(db, p, equipoId);
  if (!l.ok) return l;
  const [o] = await db`select terminado_at, bloque from equipo_onboarding where equipo_id = ${l.a.id}`;
  if (!o || o.bloque < 2) return no("datos");
  const [actual] = await db`select estado, regeneraciones from equipo_planes where equipo_id = ${l.a.id}`;
  if (actual?.estado === "aprobado") return no("datos");
  if (actual && actual.regeneraciones >= MAX_REGENERACIONES) return no("sin-permiso");
  const hecho = await armar(await contextoDe(db, l.a.id, l.a.nombre));
  const f = await db`
    insert into equipo_planes (equipo_id, datos, origen, modelo)
    values (${l.a.id}, ${JSON.stringify(hecho.plan)}::jsonb, ${hecho.origen}, ${hecho.modelo})
    on conflict (equipo_id) do update set datos = excluded.datos, origen = excluded.origen, modelo = excluded.modelo,
      regeneraciones = equipo_planes.regeneraciones + 1, generado_at = now(), actualizado_at = now()
      where equipo_planes.estado = 'borrador' and equipo_planes.regeneraciones < ${MAX_REGENERACIONES}
    returning equipo_id`;
  return f.length ? { ok: true, origen: hecho.origen } : no("sin-permiso");
};

// Cambia el borrador con una función pura. Solo el líder, con el plan sin aprobar.
const cambiarPlan = async (
  db: Db, p: Persona, equipoId: string, cambio: (plan: Plan, regeneraciones: number) => Promise<Plan | undefined> | Plan | undefined,
  contarRegeneracion = false,
): Promise<Resultado> => {
  const l = await lider(db, p, equipoId);
  if (!l.ok) return l;
  const [f] = await db`select datos, regeneraciones from equipo_planes where equipo_id = ${l.a.id} and estado = 'borrador'`;
  if (!f) return no("no-encontrado");
  if (contarRegeneracion && f.regeneraciones >= MAX_REGENERACIONES) return no("sin-permiso");
  const nuevo = await cambio(structuredClone(f.datos as Plan), f.regeneraciones as number);
  if (!nuevo) return no("datos");
  const suma = contarRegeneracion ? 1 : 0;
  const r = await db`
    update equipo_planes set datos = ${JSON.stringify(nuevo)}::jsonb, actualizado_at = now(), regeneraciones = regeneraciones + ${suma}::int
    where equipo_id = ${l.a.id} and estado = 'borrador' and regeneraciones + ${suma}::int <= ${MAX_REGENERACIONES}
    returning equipo_id`;
  return r.length ? { ok: true } : no("datos");
};

export const editarIniciativa = (
  db: Db, p: Persona, equipoId: string, id: unknown,
  d: { titulo: unknown; tarea: unknown; tiempoHoy: unknown; como: unknown; fase: unknown },
) => cambiarPlan(db, p, equipoId, (plan) => {
  const i = plan.iniciativas.find((x) => x.id === id);
  const titulo = texto(d.titulo, 140), como = texto(d.como, 800);
  if (!i || !titulo || !como || !esFase(d.fase)) return undefined;
  Object.assign(i, { titulo, tarea: texto(d.tarea, 400), tiempoHoy: texto(d.tiempoHoy, 80), como, fase: d.fase });
  return plan;
});

// Siempre queda al menos una iniciativa.
export const quitarIniciativa = (db: Db, p: Persona, equipoId: string, id: unknown) =>
  cambiarPlan(db, p, equipoId, (plan) => {
    const resto = plan.iniciativas.filter((x) => x.id !== id);
    if (resto.length === plan.iniciativas.length || resto.length === 0) return undefined;
    return { ...plan, iniciativas: resto };
  });

export const moverFase = (db: Db, p: Persona, equipoId: string, fase: unknown, direccion: unknown) =>
  cambiarPlan(db, p, equipoId, (plan) => {
    const i = plan.fases.indexOf(fase as Fase);
    const j = direccion === "arriba" ? i - 1 : direccion === "abajo" ? i + 1 : -1;
    if (i < 0 || j < 0 || j >= plan.fases.length) return undefined;
    const fases = [...plan.fases];
    [fases[i], fases[j]] = [fases[j], fases[i]];
    return { ...plan, fases };
  });

export const editarContexto = (db: Db, p: Persona, equipoId: string, contexto: unknown) =>
  cambiarPlan(db, p, equipoId, (plan) => {
    const c = texto(contexto, 6000);
    return c ? { ...plan, contexto: c } : undefined;
  });

// Otra versión de una iniciativa. Si la IA no responde, se queda la anterior y no cuenta.
export const otraVersion = async (
  db: Db, p: Persona, equipoId: string, id: unknown,
  pedir: (c: Contexto, plan: Plan, actual: Iniciativa) => Promise<Iniciativa | undefined>,
): Promise<Resultado> => {
  const l = await lider(db, p, equipoId);
  if (!l.ok) return l;
  const c = await contextoDe(db, l.a.id, l.a.nombre);
  return cambiarPlan(db, p, equipoId, async (plan) => {
    const i = plan.iniciativas.findIndex((x) => x.id === id);
    if (i < 0) return undefined;
    const nueva = await pedir(c, plan, plan.iniciativas[i]);
    if (!nueva) return undefined;
    plan.iniciativas[i] = { ...nueva, id: plan.iniciativas[i].id };
    return plan;
  }, true);
};

// Aprobar publica el plan al equipo: inicia los proyectos guiados que nombra. No se puede deshacer desde la web.
export const aprobarPlan = async (db: Db, p: Persona, equipoId: string): Promise<Resultado> => {
  const l = await lider(db, p, equipoId);
  if (!l.ok) return l;
  const [f] = await db`
    update equipo_planes set estado = 'aprobado', aprobado_at = now(), aprobado_por = ${p.email}, actualizado_at = now()
    where equipo_id = ${l.a.id} and estado = 'borrador' returning datos`;
  if (!f) return no("datos");
  const plan = f.datos as Plan;
  const orden = (x: { fase: Fase }) => plan.fases.indexOf(x.fase);
  for (const x of [...plan.proyectos].sort((a, b) => orden(a) - orden(b))) await iniciarProyecto(db, p, l.a.id, x.slug);
  return { ok: true };
};

// Panel de quien administra: en qué va cada empresa, sin lo que escribió.
export const empresasParaAdmin = async (db: Db, p: Persona) => {
  if (!(await esAdmin(db, p))) return undefined;
  const f = await db`
    select e.id, e.nombre, to_char(e.acceso_hasta, 'YYYY-MM-DD') as hasta, x.creada_por, x.personas, x.pais, x.plan, x.estado,
           to_char(x.created_at at time zone 'America/Bogota', 'YYYY-MM-DD') as creada, o.bloque, o.terminado_at is not null as terminado, p.estado as plan_estado, p.origen
    from equipo_empresas x join equipos e on e.id = x.equipo_id
    left join equipo_onboarding o on o.equipo_id = x.equipo_id left join equipo_planes p on p.equipo_id = x.equipo_id
    where e.archivado_at is null order by x.created_at desc`;
  return f.map((x) => ({
    id: x.id as string, nombre: x.nombre as string, hasta: x.hasta as string, creadaPor: x.creada_por as string,
    personas: x.personas as number, pais: x.pais as string, plan: (x.plan ?? undefined) as PlanTeams | undefined,
    estado: x.estado as "prueba" | "activa", creada: x.creada as string, bloque: (x.bloque ?? 1) as number,
    terminado: Boolean(x.terminado), planEstado: (x.plan_estado ?? undefined) as "borrador" | "aprobado" | undefined,
    origen: (x.origen ?? undefined) as "ia" | "base" | undefined,
  }));
};

// Pablo activa la empresa a mano mientras no hay cobro: ya puede sumar personas, con acceso hasta la fecha que ponga.
// Con plan, lo fija: de él sale la ayuda que ve el equipo. Sin plan, deja el que eligió la empresa.
export const activarEmpresa = async (db: Db, p: Persona, equipoId: string, hasta: unknown, plan?: unknown): Promise<Resultado> => {
  if (!(await esAdmin(db, p))) return no("sin-permiso");
  if (!ID.test(equipoId) || typeof hasta !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(hasta) || Number.isNaN(Date.parse(hasta))) return no("datos");
  const nuevo = plan === undefined || plan === null || plan === "" ? null : una(plan, PLANES_TEAMS);
  if (nuevo === undefined) return no("datos");
  const f = await db`
    with x as (
      update equipo_empresas set estado = 'activa', activada_at = coalesce(activada_at, now()), plan = coalesce(${nuevo}, plan)
      where equipo_id = ${equipoId} returning equipo_id)
    update equipos set acceso_hasta = ${hasta}::date where id in (select equipo_id from x) returning id`;
  return f.length ? { ok: true } : no("no-encontrado");
};
