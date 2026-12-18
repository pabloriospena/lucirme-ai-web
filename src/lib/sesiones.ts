// Sesiones y grabaciones de Premium (Personas, corte C; Notion, Definición · Flujo y plan para personas, 3.8, P10 y P11).
// Dos tipos (Pablo, 15 dic 2026): premium, en vivo y grabación solo para Premium; gratis, en vivo para todos y la
// repetición solo para Premium. El día, la hora y la herramienta los decide Pablo antes de la primera sesión
// (decisiones 7 y 12): mientras no los cargue, la web dice que se anuncian pronto y no inventa nada.
// El enlace de la sesión en vivo nunca va en la página: se entra por /api/sesiones/entrar, que revisa quién puede.
// Recibe la conexión como parámetro para poder probarse con una base local.
import type { Db } from "./cuenta-datos.ts";
import { leerPremium, tienePremium } from "./premium.ts";
import { TEMAS } from "../data/temas.ts";

export type TipoSesion = "premium" | "gratis";
export interface Capitulo { segundo: number; titulo: string }
export interface Sesion {
  id: string;
  slug: string;
  titulo: string;
  tema?: string;
  tipo: TipoSesion;
  /** ISO con zona. Vacío mientras Pablo no fije el día y la hora. */
  empiezaAt?: string;
  duracionMin: number;
  hayEnlace: boolean;
  /** Ruta en Vercel Blob privado. Vacía mientras la grabación no suba. */
  grabacion?: string;
  capitulos: Capitulo[];
  recurso?: string;
  resuelto?: string;
  publicada: boolean;
}

/** Minutos antes del comienzo en que aparece el botón Entrar. */
export const VENTANA_ANTES_MIN = 30;
export const MAX_CASO = 300;

const SLUG = /^[a-z0-9][a-z0-9-]{1,79}$/;
export const slugValido = (s: string) => SLUG.test(s);
export const enlaceVivoValido = (v: string) => {
  if (!v) return true;
  if (v.length > 500 || /\s/.test(v)) return false;
  try { return new URL(v).protocol === "https:"; } catch { return false; }
};
/** Ruta de un video subido a Blob a mano, sin subir carpetas ni direcciones. */
export const grabacionValida = (v: string) => !v || (/^[\w\-/ .()]+\.(mp4|webm|mov|m4v)$/i.test(v) && !v.includes("..") && !v.startsWith("/"));
export const temaValido = (t: string) => !t || (TEMAS as readonly string[]).includes(t);

/** "12:30 Título" o "1:02:05 Título", una por línea. Ignora las líneas que no se entienden. */
export const leerCapitulos = (texto: string): Capitulo[] =>
  texto.split("\n").map((l) => l.trim()).flatMap((l) => {
    const m = /^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})\s+(.{1,120})$/.exec(l);
    if (!m) return [];
    const segundo = Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]);
    return [{ segundo, titulo: m[4].trim() }];
  }).sort((a, b) => a.segundo - b.segundo).slice(0, 40);
export const marcaDe = (s: number) => {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${x}` : `${m}:${x}`;
};

const desdeFila = (f: any): Sesion => ({
  id: f.id, slug: f.slug, titulo: f.titulo, tema: f.tema ?? undefined, tipo: f.tipo,
  empiezaAt: f.empieza_at ? new Date(f.empieza_at).toISOString() : undefined, duracionMin: f.duracion_min,
  hayEnlace: Boolean(f.enlace_vivo), grabacion: f.grabacion ?? undefined,
  capitulos: Array.isArray(f.capitulos) ? f.capitulos : typeof f.capitulos === "string" ? JSON.parse(f.capitulos) : [],
  recurso: f.recurso ?? undefined, resuelto: f.resuelto ?? undefined, publicada: Boolean(f.publicada),
});

const hayTabla = async (db: Db) => (await db`select to_regclass('sesiones_personas') is not null as hay`)[0]?.hay === true;

export const listarSesiones = async (db: Db, soloPublicadas = true): Promise<Sesion[]> => {
  if (!(await hayTabla(db))) return [];
  const filas = soloPublicadas
    ? await db`select * from sesiones_personas where publicada order by empieza_at desc nulls first, created_at desc`
    : await db`select * from sesiones_personas order by empieza_at desc nulls first, created_at desc`;
  return filas.map(desdeFila);
};

export const leerSesionPorSlug = async (db: Db, slug: string, soloPublicada = true): Promise<Sesion | undefined> => {
  if (!slugValido(slug) || !(await hayTabla(db))) return undefined;
  const [f] = await db`select * from sesiones_personas where slug = ${slug}`;
  if (!f || (soloPublicada && !f.publicada)) return undefined;
  return desdeFila(f);
};

/** Si la sesión en vivo está por empezar, abierta o terminada. Sin fecha, no hay a qué entrar. */
export const momentoDe = (s: Pick<Sesion, "empiezaAt" | "duracionMin">, ahora = new Date()) => {
  if (!s.empiezaAt) return "sin-fecha" as const;
  const inicio = new Date(s.empiezaAt).getTime();
  const t = ahora.getTime();
  if (t < inicio - VENTANA_ANTES_MIN * 60_000) return "antes" as const;
  if (t <= inicio + s.duracionMin * 60_000) return "abierta" as const;
  return "terminada" as const;
};

/** La próxima sesión con fecha que no ha terminado. */
export const proximaSesion = (lista: Sesion[], ahora = new Date()) =>
  lista.filter((s) => s.publicada && s.empiezaAt && momentoDe(s, ahora) !== "terminada")
    .sort((a, b) => a.empiezaAt!.localeCompare(b.empiezaAt!))[0];

/** Lo que ya pasó, de la más reciente a la más vieja, con o sin video todavía. Filtra por tema si se pide. */
export const sesionesPasadas = (lista: Sesion[], tema?: string, ahora = new Date()) =>
  lista.filter((s) => s.publicada && (s.grabacion || momentoDe(s, ahora) === "terminada") && (!tema || s.tema === tema))
    .sort((a, b) => (b.empiezaAt ?? "").localeCompare(a.empiezaAt ?? ""));

/** En vivo: la premium solo Premium; la gratis, cualquiera con cuenta. La grabación, siempre solo Premium. */
export const puedeEntrar = (s: Pick<Sesion, "tipo">, quien: { conSesion: boolean; premium: boolean }) =>
  s.tipo === "premium" ? quien.premium : quien.conSesion;
export const puedeVerGrabacion = (quien: { premium: boolean }) => quien.premium;

/**
 * Premium para sesiones: Mi suscripción al día (pesos, puntos o Polar) o, para quien se suscribió con Polar antes del
 * 17 dic, un acceso vigente de suscripción, que es lo que ya abre el contenido de pago.
 */
export const esPremium = async (db: Db, usuarioId: string) => {
  const p = await leerPremium(db, usuarioId).catch(() => undefined);
  if (tienePremium(p?.estado)) return true;
  const [d] = await db`
    select 1 from derechos where usuario_id = ${usuarioId} and origen = 'suscripcion' and (hasta is null or hasta > now()) limit 1`;
  return Boolean(d);
};

/** El enlace de la sesión en vivo, solo si la persona puede entrar ahora. */
export const enlaceParaEntrar = async (db: Db, slug: string, quien: { conSesion: boolean; premium: boolean }, ahora = new Date()) => {
  const s = await leerSesionPorSlug(db, slug);
  if (!s) return { error: "no-existe" as const };
  if (!puedeEntrar(s, quien)) return { error: quien.conSesion ? "solo-premium" as const : "sin-cuenta" as const };
  const m = momentoDe(s, ahora);
  if (m !== "abierta") return { error: m };
  const [f] = await db`select enlace_vivo from sesiones_personas where id = ${s.id}`;
  return f?.enlace_vivo ? { enlace: f.enlace_vivo as string, sesion: s } : { error: "sin-enlace" as const };
};

export const enviarCaso = async (db: Db, usuarioId: string, texto: unknown, sesionId?: string) => {
  const t = typeof texto === "string" ? texto.replace(/\s+/g, " ").trim() : "";
  if (t.length < 3 || t.length > MAX_CASO) return { ok: false as const, error: "texto" as const };
  // Cinco casos al día por persona bastan para una sesión semanal y frenan el abuso.
  const [n] = await db`select count(*)::int as n from sesion_casos where usuario_id = ${usuarioId} and created_at > now() - interval '1 day'`;
  if ((n?.n ?? 0) >= 5) return { ok: false as const, error: "muchos" as const };
  await db`insert into sesion_casos (usuario_id, sesion_id, texto) values (${usuarioId}, ${sesionId ?? null}, ${t})`;
  return { ok: true as const };
};

export const casosRecientes = async (db: Db, limite = 50) => {
  if (!(await hayTabla(db))) return [];
  return (await db`
    select c.texto, to_char(c.created_at at time zone 'America/Bogota', 'YYYY-MM-DD HH24:MI') as cuando, s.titulo as sesion
    from sesion_casos c left join sesiones_personas s on s.id = c.sesion_id
    order by c.created_at desc limit ${limite}`) as { texto: string; cuando: string; sesion: string | null }[];
};

export interface DatosSesion {
  slug: string; titulo: string; tema: string; tipo: string; fecha: string; hora: string; duracion: string;
  enlace: string; grabacion: string; capitulos: string; recurso: string; resuelto: string; publicada: boolean;
}

/** Crea o actualiza una sesión desde el panel de Pablo. Fecha y hora en hora de Bogotá; vacías, la sesión queda sin fecha. */
export const guardarSesion = async (db: Db, d: DatosSesion) => {
  const titulo = d.titulo.trim();
  const fecha = d.fecha.trim(), hora = d.hora.trim();
  const duracion = Number(d.duracion) || 60;
  if (!slugValido(d.slug)) return { ok: false as const, error: "slug" as const };
  if (titulo.length < 3 || titulo.length > 140) return { ok: false as const, error: "titulo" as const };
  if (d.tipo !== "premium" && d.tipo !== "gratis") return { ok: false as const, error: "tipo" as const };
  if (!temaValido(d.tema)) return { ok: false as const, error: "tema" as const };
  if ((fecha || hora) && !(/^\d{4}-\d{2}-\d{2}$/.test(fecha) && /^\d{2}:\d{2}$/.test(hora))) return { ok: false as const, error: "fecha" as const };
  if (duracion < 15 || duracion > 180) return { ok: false as const, error: "duracion" as const };
  if (!enlaceVivoValido(d.enlace.trim())) return { ok: false as const, error: "enlace" as const };
  if (!grabacionValida(d.grabacion.trim())) return { ok: false as const, error: "grabacion" as const };
  const capitulos = JSON.stringify(leerCapitulos(d.capitulos));
  const cuando = fecha ? `${fecha} ${hora}` : null;
  const vacio = (v: string, max: number) => (v.trim() ? v.trim().slice(0, max) : null);
  await db`
    insert into sesiones_personas (slug, titulo, tema, tipo, empieza_at, duracion_min, enlace_vivo, grabacion, capitulos, recurso, resuelto, publicada)
    values (${d.slug}, ${titulo}, ${d.tema || null}, ${d.tipo},
      ${cuando}::timestamp at time zone 'America/Bogota', ${duracion}, ${vacio(d.enlace, 500)}, ${vacio(d.grabacion, 300)},
      ${capitulos}::jsonb, ${vacio(d.recurso, 4000)}, ${vacio(d.resuelto, 600)}, ${d.publicada})
    on conflict (slug) do update set titulo = excluded.titulo, tema = excluded.tema, tipo = excluded.tipo,
      empieza_at = excluded.empieza_at, duracion_min = excluded.duracion_min, enlace_vivo = excluded.enlace_vivo,
      grabacion = excluded.grabacion, capitulos = excluded.capitulos, recurso = excluded.recurso,
      resuelto = excluded.resuelto, publicada = excluded.publicada, updated_at = now()`;
  return { ok: true as const };
};

const formatoFecha = new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" });
/** "miércoles, 14 de enero, 7:00 p. m." en hora de Bogotá. */
export const fechaSesion = (iso: string) => `${formatoFecha.format(new Date(iso))}, hora de Bogotá`;
const formatoDia = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Bogota" });
export const diaSesion = (iso: string) => formatoDia.format(new Date(iso));
