// Inscripción a los eventos gratis con temas propuestos (Notion, Product · Web v2 · Personas, inscripción a eventos gratis
// con temas propuestos; plan de sesiones, sección 5.1). Un evento gratis es la clase abierta anunciada en /clases
// (data/clase-abierta.ts) o una sesión gratis con fecha, cargada desde /sesiones/admin. Las tablas están en db/032.
import { claseAbierta } from "../data/clase-abierta.ts";
import { TEMAS } from "../data/temas.ts";
import type { Db } from "./cuenta-datos.ts";
import { fechaSesion, listarSesiones, momentoDe, slugValido } from "./sesiones.ts";

export const MAX_PROPUESTA = 200;

export interface EventoGratis { slug: string; titulo: string; inicio: string; cuando: string; esClase: boolean }

/** Los eventos gratis con inscripción abierta, el más cercano primero. Si la base falla, queda la clase anunciada. */
export const eventosGratis = async (db?: Db, ahora: Date = new Date()): Promise<EventoGratis[]> => {
  const clase = claseAbierta(ahora);
  const eventos: EventoGratis[] = clase ? [{ slug: clase.slug, titulo: clase.titulo, inicio: clase.inicio, cuando: clase.cuando, esClase: true }] : [];
  if (db) {
    try {
      for (const s of await listarSesiones(db)) {
        if (s.tipo !== "gratis" || !s.empiezaAt || momentoDe(s, ahora) === "terminada" || !slugValido(s.slug)) continue;
        // La misma clase cargada también como sesión no sale dos veces.
        if (eventos.some((e) => e.slug === s.slug || Date.parse(e.inicio) === Date.parse(s.empiezaAt!))) continue;
        eventos.push({ slug: s.slug, titulo: s.titulo, inicio: s.empiezaAt, cuando: `${fechaSesion(s.empiezaAt)}.`, esClase: false });
      }
    } catch (e) {
      console.warn("[inscripciones] No se pudieron leer las sesiones gratis", e);
    }
  }
  return eventos.sort((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio));
};

export const temasValidos = (v: unknown): string[] =>
  [...new Set((Array.isArray(v) ? v : []).filter((t): t is string => typeof t === "string").map((t) => t.trim())
    .filter((t) => (TEMAS as readonly string[]).includes(t)))];

export const propuestaValida = (v: unknown): string | undefined =>
  (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, MAX_PROPUESTA) : "") || undefined;

const hayTabla = async (db: Db) => (await db`select to_regclass('inscripciones') is not null as hay`)[0]?.hay === true;

/** Inscribe al contacto de ese correo (ya anotado en el funnel). Inscribirse otra vez actualiza los temas. */
export const inscribir = async (
  db: Db, d: { email: string; evento: Pick<EventoGratis, "slug" | "titulo">; temas: string[]; propuesta?: string },
): Promise<boolean> => {
  const temas = `{${d.temas.map((t) => `"${t.replace(/["\\]/g, "")}"`).join(",")}}`;
  const f = await db`
    insert into inscripciones (evento, titulo, contacto_id, temas, propuesta)
    select ${d.evento.slug}, ${d.evento.titulo}, id, ${temas}::text[], ${d.propuesta ?? null} from contactos where email = ${d.email.trim().toLowerCase()}
    on conflict (evento, contacto_id) do update set titulo = excluded.titulo,
      temas = case when cardinality(excluded.temas) > 0 then excluded.temas else inscripciones.temas end,
      propuesta = coalesce(excluded.propuesta, inscripciones.propuesta), updated_at = now()
    returning id`;
  return f.length > 0;
};

/** En qué eventos ya está inscrita una persona. */
export const misEventos = async (db: Db, emails: string[]): Promise<Set<string>> => {
  const lista = emails.filter(Boolean).map((e) => e.toLowerCase());
  if (!lista.length || !(await hayTabla(db))) return new Set();
  const f = await db`select i.evento from inscripciones i join contactos c on c.id = i.contacto_id where c.email = any(${lista})`;
  return new Set(f.map((x) => x.evento as string));
};

export interface ResumenEvento {
  evento: string;
  titulo: string;
  inscritos: number;
  temas: { tema: string; veces: number }[];
  propuestas: string[];
}

/** Para el panel de Pablo: inscritos por evento, temas más marcados y lo que escribieron. Sin correos ni nombres. */
export const resumenInscripciones = async (db: Db): Promise<{ eventos: ResumenEvento[]; sinEnviar: number } | undefined> => {
  if (!(await hayTabla(db))) return undefined;
  const totales = await db`
    select evento, max(titulo) as titulo, count(*)::int as inscritos from inscripciones group by evento order by max(created_at) desc limit 30`;
  const temas = await db`
    select evento, t as tema, count(*)::int as veces from inscripciones, unnest(temas) as t group by evento, t order by veces desc, tema`;
  const propuestas = await db`select evento, propuesta from inscripciones where propuesta is not null order by updated_at desc limit 500`;
  const [p] = await db`select count(*)::int as n from eventos_funnel where mailerlite_pendiente is not null and mailerlite_at is null`;
  return {
    sinEnviar: (p?.n as number) ?? 0,
    eventos: totales.map((x) => ({
      evento: x.evento as string,
      titulo: x.titulo as string,
      inscritos: x.inscritos as number,
      temas: temas.filter((t) => t.evento === x.evento).map((t) => ({ tema: t.tema as string, veces: t.veces as number })),
      propuestas: propuestas.filter((t) => t.evento === x.evento).map((t) => t.propuesta as string),
    })),
  };
};
