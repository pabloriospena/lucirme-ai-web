// LuciRMe Teams, corte B: invitar al equipo, estado de cada persona, enlace de invitación, arranque E0 a E5
// y ayuda según el plan con el pedido de revisiones del Asíncrono.
// Reglas, las mismas de equipos.ts y empresas.ts:
// 1. Solo el líder invita, ve los estados, el enlace y las solicitudes. Lo ajeno responde igual que lo inexistente.
// 2. Una empresa en prueba no suma personas, ni por correo ni por enlace, hasta que Pablo la activa.
// 3. Quien administra ve la cola de revisiones. Nunca ve las respuestas del equipo.
// Recibe la conexión como parámetro para poder probarse con una base local.
import { randomBytes } from "node:crypto";
import { AREAS, ONBOARDING, type Area } from "../data/empresas-teams.ts";
import { accesoEquipo, agregarMiembro, enPrueba, ROLES, type Resultado, type Rol } from "./equipos.ts";
import { esAdmin, type Db, type Persona } from "./portal.ts";

export const INCLUIDAS = 10;
export const CUPO_REVISIONES = 4;
export const MAX_POR_LISTA = 50;
const DIAS_INACTIVA = 14;

// Personas extra en Autónomo y Asíncrono, por persona al mes (Reglas sección 3, Pablo, 15 dic 2026).
export const PRECIO_EXTRA = {
  COP: [{ desde: 11, hasta: 25, valor: 12000 }, { desde: 26, hasta: 50, valor: 8000 }, { desde: 51, hasta: Infinity, valor: 5000 }],
  USD: [{ desde: 11, hasta: 25, valor: 5 }, { desde: 26, hasta: 50, valor: 4 }, { desde: 51, hasta: Infinity, valor: 2 }],
} as const;
export const monedaDe = (pais?: string) => (pais === "Colombia" ? "COP" : "USD") as keyof typeof PRECIO_EXTRA;
// Lo que suman al mes las personas por encima de las incluidas.
export const valorExtra = (personas: number, moneda: keyof typeof PRECIO_EXTRA) =>
  PRECIO_EXTRA[moneda].reduce((s, t) => s + Math.max(0, Math.min(personas, t.hasta) - t.desde + 1) * t.valor, 0);
export const formatoValor = (v: number, moneda: keyof typeof PRECIO_EXTRA) =>
  moneda === "COP" ? `${new Intl.NumberFormat("es-CO").format(v)} COP` : `${v} USD`;

const no = (error: "no-encontrado" | "sin-permiso" | "vencido" | "datos") => ({ ok: false as const, error });
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CORREO = /[^\s@<>,;"']+@[^\s@<>,;"']+\.[^\s@<>,;"'.]+/;
const texto = (v: unknown, max = 120) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const esArea = (v: unknown): v is Area => typeof v === "string" && AREAS.some((a) => a.clave === v);
const sinTilde = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const esRol = (v: unknown): v is Rol => typeof v === "string" && Object.hasOwn(ROLES, v);

// Correos de servicios públicos: con ellos el enlace nunca deja entrar solo, porque cualquiera tiene uno.
const PUBLICOS = new Set([
  "gmail.com", "googlemail.com", "hotmail.com", "hotmail.es", "outlook.com", "outlook.es", "live.com", "msn.com",
  "yahoo.com", "yahoo.es", "icloud.com", "me.com", "aol.com", "protonmail.com", "proton.me", "gmx.com", "zoho.com",
]);
export const dominioDe = (correo: string) => {
  const d = correo.toLowerCase().split("@")[1] ?? "";
  return d && !PUBLICOS.has(d) ? d : "";
};

const lider = async (db: Db, p: Persona, equipoId: string) => {
  const a = await accesoEquipo(db, p, equipoId);
  if (!a || a.rol !== "lider") return no("no-encontrado");
  return { ok: true as const, a };
};

// Marca que la persona entró al equipo. Se escribe como mucho una vez por hora.
// Si la columna de db/018 todavía no existe, no pasa nada.
export const marcarIngreso = async (db: Db, miembroId: string) => {
  try {
    await db`
      update equipo_miembros set primer_ingreso_at = coalesce(primer_ingreso_at, now()), ultimo_ingreso_at = now()
      where id = ${miembroId} and (ultimo_ingreso_at is null or ultimo_ingreso_at < now() - interval '1 hour')`;
  } catch {}
};

export const ESTADOS_PERSONA = { invitada: "Invitada", entro: "Entró", entrego: "Primera entrega", inactiva: `Inactiva ${DIAS_INACTIVA} días` } as const;
export type EstadoPersona = keyof typeof ESTADOS_PERSONA;

// Quién está en el equipo y en qué va, para el líder. Cuenta entregas, no muestra respuestas.
export const personasConEstado = async (db: Db, p: Persona, equipoId: string) => {
  const l = await lider(db, p, equipoId);
  if (!l.ok) return undefined;
  const f = await db`
    select m.id, m.nombre, m.email, m.rol, m.area, m.primer_ingreso_at is not null as entro,
      (exists (select 1 from equipo_respuestas r where r.equipo_id = m.equipo_id and r.miembro_id = m.id)
        or exists (select 1 from equipo_evidencias v where v.equipo_id = m.equipo_id and v.miembro_id = m.id)) as entrego,
      coalesce(greatest(m.ultimo_ingreso_at, (select max(ev.creado_at) from equipo_eventos ev where ev.equipo_id = m.equipo_id and ev.miembro_id = m.id))
        < now() - make_interval(days => ${DIAS_INACTIVA}::int), false) as quieta
    from equipo_miembros m where m.equipo_id = ${l.a.id} and m.archivado_at is null order by m.created_at, m.nombre`;
  return f.map((x) => ({
    id: x.id as string, nombre: x.nombre as string, correo: x.email as string, rol: x.rol as Rol,
    area: (x.area ?? undefined) as Area | undefined,
    estado: (!x.entro ? "invitada" : x.quieta ? "inactiva" : x.entrego ? "entrego" : "entro") as EstadoPersona,
  }));
};

export interface Fila { nombre: string; correo: string; rol: Rol; area?: Area }

// Una lista pegada, una persona por línea: el correo y, si está, el nombre. Sin repetidos.
export const leerLista = (v: unknown): Fila[] => {
  const filas: Fila[] = [];
  for (const linea of String(v ?? "").split(/\r?\n/)) {
    const m = linea.match(CORREO);
    if (!m) continue;
    const correo = m[0].toLowerCase();
    if (filas.some((f) => f.correo === correo)) continue;
    // Un pedazo separado por coma que es el nombre de un área, como Ventas, la fija. Así escribe la página a los líderes de la bienvenida.
    const pedazos = linea.replace(m[0], "").split(/[,;\t|]/).map((x) => texto(x.replace(/[<>"']/g, " ")));
    const area = AREAS.find((a) => pedazos.some((x) => sinTilde(x) === sinTilde(a.nombre)))?.clave;
    const nombre = texto(pedazos.filter((x) => !area || sinTilde(x) !== sinTilde(AREAS.find((a) => a.clave === area)!.nombre)).join(" "));
    filas.push({ nombre: nombre || correo.split("@")[0], correo, rol: "integrante", ...(area ? { area } : {}) });
    if (filas.length >= MAX_POR_LISTA) break;
  }
  return filas;
};

export type ResultadoInvitacion = { correo: string; nombre: string; estado: "agregada" | "ya-estaba" | "error"; envio?: Envio };
export type Envio = "enviada" | "ya-tiene-cuenta" | "sin-envio" | "error";

// Agrega a las personas con su rol y su área. El correo lo manda Clerk solo si quien llama pasa enviar.
export const invitar = async (
  db: Db, p: Persona, equipoId: string, filas: unknown[], enviar?: (correo: string) => Promise<Envio>,
): Promise<Resultado<{ resultados: ResultadoInvitacion[] }>> => {
  const l = await lider(db, p, equipoId);
  if (!l.ok) return l;
  if (l.a.vencido) return no("vencido");
  if (await enPrueba(db, l.a.id)) return no("sin-permiso");
  if (!Array.isArray(filas) || filas.length === 0 || filas.length > MAX_POR_LISTA) return no("datos");
  const resultados: ResultadoInvitacion[] = [];
  for (const x of filas as any[]) {
    const correo = texto(x?.correo, 160).toLowerCase(), nombre = texto(x?.nombre) || correo.split("@")[0];
    const area = esArea(x?.area) ? x.area : null;
    if (!CORREO.test(correo) || !esRol(x?.rol)) { resultados.push({ correo, nombre, estado: "error" }); continue; }
    const [antes] = await db`select 1 from equipo_miembros where equipo_id = ${l.a.id} and email = ${correo} and archivado_at is null`;
    if (antes) { resultados.push({ correo, nombre, estado: "ya-estaba" }); continue; }
    const r = await agregarMiembro(db, p, l.a.id, { correo, nombre, rol: x.rol });
    if (!r.ok) { resultados.push({ correo, nombre, estado: "error" }); continue; }
    await db`update equipo_miembros set area = ${area}, invitado_at = now() where equipo_id = ${l.a.id} and email = ${correo}`;
    resultados.push({ correo, nombre, estado: "agregada", envio: enviar ? await enviar(correo) : "sin-envio" });
  }
  return { ok: true, resultados };
};

export const cambiarArea = async (db: Db, p: Persona, equipoId: string, miembroId: string, area: unknown): Promise<Resultado> => {
  const l = await lider(db, p, equipoId);
  if (!l.ok) return l;
  if (l.a.vencido) return no("vencido");
  if (!ID.test(miembroId) || (area !== "" && !esArea(area))) return no("datos");
  const f = await db`update equipo_miembros set area = ${area === "" ? null : area} where id = ${miembroId} and equipo_id = ${l.a.id} and archivado_at is null returning id`;
  return f.length ? { ok: true } : no("datos");
};

// Enlace de invitación. Cambiarlo invalida el anterior.
export const verEnlace = async (db: Db, p: Persona, equipoId: string) => {
  const l = await lider(db, p, equipoId);
  if (!l.ok) return undefined;
  const [f] = await db`select token, dominio from equipo_enlaces where equipo_id = ${l.a.id}`;
  return f ? { token: f.token as string, dominio: f.dominio as string } : null;
};

export const crearEnlace = async (db: Db, p: Persona, equipoId: string): Promise<Resultado<{ token: string }>> => {
  const l = await lider(db, p, equipoId);
  if (!l.ok) return l;
  if (l.a.vencido) return no("vencido");
  if (await enPrueba(db, l.a.id)) return no("sin-permiso");
  const token = randomBytes(18).toString("base64url");
  await db`
    insert into equipo_enlaces (equipo_id, token, dominio) values (${l.a.id}, ${token}, ${dominioDe(p.email)})
    on conflict (equipo_id) do update set token = excluded.token, dominio = excluded.dominio, creado_at = now()`;
  return { ok: true, token };
};

export const quitarEnlace = async (db: Db, p: Persona, equipoId: string): Promise<Resultado> => {
  const l = await lider(db, p, equipoId);
  if (!l.ok) return l;
  await db`delete from equipo_enlaces where equipo_id = ${l.a.id}`;
  return { ok: true };
};

// Nombre del equipo de un enlace vigente, para la página de unirse. Un enlace que no sirve responde undefined.
export const equipoDeEnlace = async (db: Db, token: unknown) => {
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{20,64}$/.test(token)) return undefined;
  const [e] = await db`
    select q.id, q.nombre from equipo_enlaces x join equipos q on q.id = x.equipo_id
    where x.token = ${token} and q.archivado_at is null and q.acceso_hasta >= (now() at time zone 'America/Bogota')::date`;
  if (!e || (await enPrueba(db, e.id as string))) return undefined;
  return { id: e.id as string, nombre: e.nombre as string };
};

// Quien abre el enlace ya entró con su correo. Si es del dominio de la empresa, queda en el equipo como integrante.
// Si no, queda una solicitud que el líder aprueba. Un enlace viejo o de un equipo en prueba responde igual que uno que no existe.
export const unirse = async (
  db: Db, p: Persona, token: unknown, nombre: unknown,
): Promise<Resultado<{ equipoId: string; como: "miembro" | "entro" | "solicitud" }>> => {
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{20,64}$/.test(token)) return no("no-encontrado");
  const [e] = await db`
    select x.equipo_id, x.dominio, q.acceso_hasta < (now() at time zone 'America/Bogota')::date as vencido
    from equipo_enlaces x join equipos q on q.id = x.equipo_id where x.token = ${token} and q.archivado_at is null`;
  if (!e) return no("no-encontrado");
  const equipoId = e.equipo_id as string;
  if (await accesoEquipo(db, p, equipoId)) return { ok: true, equipoId, como: "miembro" };
  if (e.vencido || (await enPrueba(db, equipoId))) return no("no-encontrado");
  const n = texto(nombre) || p.email.split("@")[0];
  if (e.dominio && dominioDe(p.email) === e.dominio) {
    await db`
      insert into equipo_miembros (equipo_id, email, nombre, rol, invitado_at) values (${equipoId}, ${p.email}, ${n}, 'integrante', now())
      on conflict (equipo_id, email) do update set archivado_at = null, rol = 'integrante', invitado_at = now()
        where equipo_miembros.archivado_at is not null`;
    return { ok: true, equipoId, como: "entro" };
  }
  await db`
    insert into equipo_solicitudes (equipo_id, email, nombre) values (${equipoId}, ${p.email}, ${n})
    on conflict (equipo_id, email) do update set nombre = excluded.nombre, estado = 'pendiente', created_at = now(), resuelta_at = null
      where equipo_solicitudes.estado = 'aprobada'`;
  return { ok: true, equipoId, como: "solicitud" };
};

export const solicitudesDe = async (db: Db, p: Persona, equipoId: string) => {
  const l = await lider(db, p, equipoId);
  if (!l.ok) return undefined;
  const f = await db`select id, email, nombre from equipo_solicitudes where equipo_id = ${l.a.id} and estado = 'pendiente' order by created_at`;
  return f.map((x) => ({ id: x.id as string, correo: x.email as string, nombre: x.nombre as string }));
};

export const resolverSolicitud = async (
  db: Db, p: Persona, equipoId: string, id: string, decision: unknown,
): Promise<Resultado> => {
  const l = await lider(db, p, equipoId);
  if (!l.ok) return l;
  if (l.a.vencido) return no("vencido");
  if (!ID.test(id) || (decision !== "aprobar" && decision !== "rechazar")) return no("datos");
  const [s] = await db`select email, nombre from equipo_solicitudes where id = ${id} and equipo_id = ${l.a.id} and estado = 'pendiente'`;
  if (!s) return no("no-encontrado");
  if (decision === "aprobar") {
    const r = await agregarMiembro(db, p, l.a.id, { correo: s.email, nombre: s.nombre || String(s.email).split("@")[0], rol: "integrante" });
    const [ya] = await db`select 1 from equipo_miembros where equipo_id = ${l.a.id} and email = ${s.email} and archivado_at is null`;
    if (!r.ok && !ya) return r;
    await db`update equipo_miembros set invitado_at = now() where equipo_id = ${l.a.id} and email = ${s.email} and invitado_at is null`;
  }
  await db`update equipo_solicitudes set estado = ${decision === "aprobar" ? "aprobada" : "rechazada"}, resuelta_at = now() where id = ${id}`;
  return { ok: true };
};

// Ayuda según el plan. Un equipo creado a mano por Pablo es de acompañamiento en vivo.
export type Ayuda =
  | { tipo: "prueba" | "autonomo" }
  | { tipo: "asincrono"; usadas: number; cupo: number }
  | { tipo: "en-vivo"; proxima?: { titulo: string; fecha?: string } };

export const ayudaDe = async (db: Db, p: Persona, equipoId: string): Promise<Ayuda | undefined> => {
  const a = await accesoEquipo(db, p, equipoId);
  if (!a) return undefined;
  const [x] = await db`select plan, estado from equipo_empresas where equipo_id = ${a.id}`.catch(() => [undefined]);
  if (x?.estado === "prueba") return { tipo: "prueba" };
  if (x?.plan === "autonomo") return { tipo: "autonomo" };
  if (x?.plan === "asincrono") {
    const [n] = await db`
      select count(*)::int as n from equipo_revisiones where equipo_id = ${a.id}
        and created_at >= (date_trunc('month', now() at time zone 'America/Bogota') at time zone 'America/Bogota')`;
    return { tipo: "asincrono", usadas: n.n as number, cupo: CUPO_REVISIONES };
  }
  const [s] = await db`
    select titulo, to_char(fecha, 'YYYY-MM-DD') as fecha from equipo_sesiones
    where equipo_id = ${a.id} and archivado_at is null and not hecha
    order by fecha asc nulls last, created_at limit 1`.catch(() => [undefined]);
  return { tipo: "en-vivo", proxima: s ? { titulo: s.titulo as string, fecha: (s.fecha ?? undefined) as string | undefined } : undefined };
};

// Cualquier persona del equipo puede pedir una revisión, mientras quede cupo en el mes.
export const pedirRevision = async (db: Db, p: Persona, equipoId: string, pedido: unknown): Promise<Resultado> => {
  const a = await accesoEquipo(db, p, equipoId);
  if (!a) return no("no-encontrado");
  if (a.vencido) return no("vencido");
  const t = typeof pedido === "string" ? pedido.replace(/\r\n/g, "\n").trim().slice(0, 1000) : "";
  if (!t) return no("datos");
  const ayuda = await ayudaDe(db, p, a.id);
  if (ayuda?.tipo !== "asincrono") return no("sin-permiso");
  // El cupo se revisa en la misma instrucción que escribe, para que dos pedidos a la vez no pasen de 4.
  const f = await db`
    insert into equipo_revisiones (equipo_id, miembro_id, pedido)
    select ${a.id}::uuid, ${a.miembroId}::uuid, ${t}
    where (select count(*) from equipo_revisiones where equipo_id = ${a.id}
      and created_at >= (date_trunc('month', now() at time zone 'America/Bogota') at time zone 'America/Bogota')) < ${CUPO_REVISIONES}
    returning id`;
  return f.length ? { ok: true } : no("sin-permiso");
};

// Cola de Pablo: lo que pidieron los equipos, lo más viejo primero.
export const revisionesParaAdmin = async (db: Db, p: Persona) => {
  if (!(await esAdmin(db, p))) return undefined;
  const f = await db`
    select r.id, e.nombre as equipo, m.nombre, r.pedido, to_char(r.created_at at time zone 'America/Bogota', 'YYYY-MM-DD') as dia
    from equipo_revisiones r join equipos e on e.id = r.equipo_id join equipo_miembros m on m.id = r.miembro_id
    where r.estado = 'pedida' order by r.created_at`;
  return f.map((x) => ({ id: x.id as string, equipo: x.equipo as string, nombre: x.nombre as string, pedido: x.pedido as string, dia: x.dia as string }));
};

export const marcarRevisionHecha = async (db: Db, p: Persona, id: string): Promise<Resultado> => {
  if (!(await esAdmin(db, p))) return no("sin-permiso");
  if (!ID.test(id)) return no("datos");
  const f = await db`update equipo_revisiones set estado = 'hecha', hecha_at = now() where id = ${id} and estado = 'pedida' returning id`;
  return f.length ? { ok: true } : no("no-encontrado");
};

// Arranque E0 a E5 de una empresa, como lo promete /empresas. Lo calcula de lo que ya pasó, sin que nadie lo marque.
export const arranque = async (db: Db, p: Persona, equipoId: string, proyectoCompleto: boolean) => {
  const l = await lider(db, p, equipoId);
  if (!l.ok) return undefined;
  const [f] = await db`
    select o.terminado_at is not null as bienvenida, pl.estado = 'aprobado' as plan,
      (select count(*)::int from equipo_miembros m where m.equipo_id = x.equipo_id and m.archivado_at is null and m.email <> x.creada_por) as invitadas,
      (select count(*)::int from equipo_miembros m where m.equipo_id = x.equipo_id and m.archivado_at is null and m.primer_ingreso_at is not null and m.email <> x.creada_por) as entraron,
      exists (select 1 from equipo_respuestas r where r.equipo_id = x.equipo_id)
        or exists (select 1 from equipo_evidencias v where v.equipo_id = x.equipo_id and v.miembro_id <> (select id from equipo_miembros c where c.equipo_id = x.equipo_id and c.email = x.creada_por)) as entrega
    from equipo_empresas x left join equipo_onboarding o on o.equipo_id = x.equipo_id left join equipo_planes pl on pl.equipo_id = x.equipo_id
    where x.equipo_id = ${l.a.id}`;
  if (!f) return undefined;
  const meta = 3;
  const hechos = [
    { hecho: Boolean(f.bienvenida), detalle: f.bienvenida ? "Contaste de tu empresa." : "Falta terminar la bienvenida." },
    { hecho: f.invitadas >= meta, detalle: `${f.invitadas} de ${meta} personas invitadas para arrancar.` },
    { hecho: Boolean(f.plan), detalle: f.plan ? "Plan aprobado." : "Falta aprobar el plan." },
    { hecho: f.entraron >= meta, detalle: `${f.entraron} de ${meta} personas ya entraron.` },
    { hecho: Boolean(f.entrega), detalle: f.entrega ? "Llegó la primera entrega." : "Falta la primera entrega del equipo." },
    { hecho: proyectoCompleto, detalle: proyectoCompleto ? "Terminaron un proyecto guiado." : "Se cierra al terminar el primer proyecto guiado." },
  ];
  return ONBOARDING.map((x, i) => ({ e: x.e, t: x.t, ...hechos[i] }));
};
