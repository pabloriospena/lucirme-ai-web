// Convocatoria abierta (db/050): el formulario de postulación al reto mensual, dentro de Hagámoslo juntos.
// Tres datos del negocio, el contacto y la casilla. La votación viene después. Recibe la conexión como parámetro.
import type { Db } from "./cuenta-datos.ts";

export interface Postulacion { negocio: string; problema: string; compartirCon: string; email: string; whatsapp: string }

const linea = (v: unknown, largo: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, largo) : "");

/** Los datos limpios, o el primer campo que falta. */
export const leerPostulacion = (b: Record<string, unknown>): { datos: Postulacion } | { falta: keyof Postulacion } => {
  const datos = {
    negocio: linea(b.negocio, 100),
    problema: linea(b.problema, 400),
    compartirCon: linea(b.compartirCon, 160),
    email: linea(b.email, 160).toLowerCase(),
    whatsapp: linea(b.whatsapp, 30),
  };
  if (datos.negocio.length < 2) return { falta: "negocio" };
  if (datos.problema.length < 5) return { falta: "problema" };
  if (datos.compartirCon.length < 2) return { falta: "compartirCon" };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datos.email)) return { falta: "email" };
  if (datos.whatsapp && !/^\+?[\d ()-]{7,30}$/.test(datos.whatsapp)) return { falta: "whatsapp" };
  return { datos };
};

export const hayConvocatoria = async (db: Db) =>
  (await db`select to_regclass('convocatoria_postulaciones') is not null as hay`)[0]?.hay === true;

export const guardarPostulacion = async (db: Db, p: Postulacion, version: string, usuarioId: string | null = null) => {
  await db`
    insert into convocatoria_postulaciones (usuario_id, email, whatsapp, negocio, problema, compartir_con, autorizo_version)
    values (${usuarioId}, ${p.email}, ${p.whatsapp}, ${p.negocio}, ${p.problema}, ${p.compartirCon}, ${version})
    on conflict (email, mes) do update set usuario_id = coalesce(excluded.usuario_id, convocatoria_postulaciones.usuario_id),
      whatsapp = excluded.whatsapp, negocio = excluded.negocio, problema = excluded.problema,
      compartir_con = excluded.compartir_con, autorizo_version = excluded.autorizo_version, created_at = now()`;
};

export interface Recibida extends Postulacion { fecha: string }

export const leerPostulaciones = async (db: Db, cuantas = 100): Promise<Recibida[]> =>
  (await db`
    select created_at as fecha, email, whatsapp, negocio, problema, compartir_con as "compartirCon"
    from convocatoria_postulaciones order by created_at desc limit ${cuantas}`) as Recibida[];
