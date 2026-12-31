// Diagnósticos y respuestas en Neon (db/047). Recibe la conexión para poder probarse con un Postgres local.
import { createHash, randomBytes } from "node:crypto";
import type { Db } from "../cuenta-datos.ts";
import { TOPE, type Plan, type Respuesta } from "./calculo.ts";

export interface Equipo {
  id: string; slug: string; llave: string; nombre: string; invitados: number; idioma: number; areas: string[];
  practica: boolean; pregunta: string; plan: Plan; ola: 1 | 2; abierto: boolean; acciones: Record<string, unknown>; creado_at: string | Date; usuario_id?: string | null;
}

export const COOKIE_LLAVES = "lucirme_diag";
const huella = (s: string) => createHash("sha256").update(s).digest("hex");

/** La cookie guarda hasta 5 parejas slug.llave. */
export const leerLlaves = (cookie = "") =>
  cookie.split("~").map((x) => x.split(".")).filter((p) => p.length === 2 && /^[a-z0-9-]+$/.test(p[0]) && /^[a-f0-9]{32}$/.test(p[1])) as [string, string][];
export const sumarLlave = (cookie: string | undefined, slug: string, llave: string) =>
  [[slug, llave], ...leerLlaves(cookie).filter(([s]) => s !== slug)].slice(0, 5).map((p) => p.join(".")).join("~");

export const slugDe = (nombre: string) =>
  nombre.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 24).replace(/-+$/, "") || "equipo";

export const hayDiagnostico = async (db: Db) =>
  Boolean((await db`select to_regclass('public.diag_ia_equipos') as t`)[0]?.t);

export const porSlug = async (db: Db, slug: string): Promise<Equipo | undefined> =>
  /^[a-z0-9-]{1,40}$/.test(slug) ? ((await db`select * from diag_ia_equipos where slug = ${slug}`)[0] as Equipo | undefined) : undefined;

/** El diagnóstico, solo si la cookie trae su llave. */
export const conLlave = async (db: Db, slug: string, cookie?: string): Promise<{ equipo: Equipo; llave: string } | undefined> => {
  const par = leerLlaves(cookie).find(([s]) => s === slug);
  if (!par) return undefined;
  const equipo = await porSlug(db, slug);
  return equipo && equipo.llave === huella(par[1]) ? { equipo, llave: par[1] } : undefined;
};

export type Cuenta = () => Promise<string | undefined>;

/** Entra quien tiene la llave o la cuenta con la que se creó. La cuenta solo se consulta si no hay llave. */
export const conAcceso = async (db: Db, slug: string, cookie?: string, cuenta?: Cuenta): Promise<{ equipo: Equipo; llave?: string } | undefined> => {
  const porLlave = await conLlave(db, slug, cookie);
  if (porLlave) return porLlave;
  const id = await cuenta?.();
  if (!id) return undefined;
  const equipo = await porSlug(db, slug);
  return equipo && equipo.usuario_id === id ? { equipo } : undefined;
};

/** El plan gratis permite un diagnóstico abierto por cuenta. */
export const abiertoDeLaCuenta = async (db: Db, usuario: string): Promise<Equipo | undefined> =>
  (await db`select * from diag_ia_equipos where usuario_id = ${usuario} and abierto and plan = 'gratis' order by creado_at desc limit 1`)[0] as Equipo | undefined;

export const ultimoDeLaCuenta = async (db: Db, usuario: string): Promise<string | undefined> =>
  (await db`select slug from diag_ia_equipos where usuario_id = ${usuario} order by creado_at desc limit 1`)[0]?.slug as string | undefined;

export interface Nuevo { nombre: string; invitados: number; idioma: number; areas: string[]; practica: boolean; pregunta: string }

export const crearEquipo = async (db: Db, n: Nuevo, usuario: string) => {
  const llave = randomBytes(16).toString("hex");
  for (let intento = 0; intento < 4; intento++) {
    const slug = `${slugDe(n.nombre)}-${randomBytes(3).toString("hex").slice(0, 4 + intento)}`;
    const [fila] = await db`
      insert into diag_ia_equipos (slug, llave, nombre, invitados, idioma, areas, practica, pregunta, usuario_id)
      values (${slug}, ${huella(llave)}, ${n.nombre}, ${n.invitados}, ${n.idioma}, ${JSON.stringify(n.areas)}::jsonb, ${n.practica}, ${n.pregunta}, ${usuario})
      on conflict (slug) do nothing
      returning slug`;
    if (fila) return { slug, llave };
  }
  throw new Error("No se pudo crear la dirección del diagnóstico");
};

export const contarRespuestas = async (db: Db, e: Equipo): Promise<number> =>
  Number((await db`select count(*) as n from diag_ia_respuestas where equipo_id = ${e.id} and ola = ${e.ola}`)[0]?.n ?? 0);

export const respuestasDe = async (db: Db, e: Equipo, ola: number): Promise<Respuesta[]> =>
  (await db`select datos from diag_ia_respuestas where equipo_id = ${e.id} and ola = ${ola} order by creado_at`).map((f) => f.datos as Respuesta);

/** Guarda la respuesta si el diagnóstico sigue abierto y no llegó a su tope. */
export const guardarRespuesta = async (db: Db, e: Equipo, r: Respuesta) => {
  const [fila] = await db`
    insert into diag_ia_respuestas (equipo_id, ola, datos)
    select id, ola, ${JSON.stringify(r)}::jsonb from diag_ia_equipos
    where id = ${e.id} and abierto
      and (select count(*) from diag_ia_respuestas x where x.equipo_id = diag_ia_equipos.id and x.ola = diag_ia_equipos.ola) < ${TOPE[e.plan]}
    returning id`;
  return Boolean(fila);
};

export const cambiarAbierto = (db: Db, e: Equipo, abierto: boolean) => db`update diag_ia_equipos set abierto = ${abierto} where id = ${e.id}`;
export const abrirCompleto = (db: Db, e: Equipo) => db`update diag_ia_equipos set plan = 'completo' where id = ${e.id}`;
export const segundaOla = (db: Db, e: Equipo) => db`update diag_ia_equipos set ola = 2, abierto = true where id = ${e.id} and plan = 'completo' and ola = 1`;
export const borrarEquipo = (db: Db, e: Equipo) => db`delete from diag_ia_equipos where id = ${e.id}`;
export const guardarAccion = (db: Db, e: Equipo, id: string, accion: unknown) =>
  db`update diag_ia_equipos set acciones = acciones || ${JSON.stringify({ [id]: accion })}::jsonb where id = ${e.id}`;
