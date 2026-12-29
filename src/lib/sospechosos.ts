// Inscripciones que parecen de un robot (db/045): se guardan aparte, se sacan de la lista de la clase y se pueden recuperar.
import type { Db } from "./cuenta-datos.ts";
import { registrarAutorizacion } from "./autorizaciones.ts";
import { anotar, fetchMailerLite, marcarEnviado, ML_SUSCRIPTORES, type Origen } from "./funnel.ts";
import { inscribir } from "./inscripciones.ts";
import type { Motivo } from "./robots.ts";

export const hayTablaSospechosos = async (db: Db) =>
  (await db`select to_regclass('inscripciones_sospechosas') is not null as hay`)[0]?.hay === true;

const arreglo = (v: string[]) => `{${v.map((t) => `"${t.replace(/["\\]/g, "")}"`).join(",")}}`;

export interface Sospecha {
  email: string;
  evento?: { slug: string; titulo: string };
  nombre?: string;
  temas: string[];
  propuesta?: string;
  motivos: Motivo[];
  casilla: string;
}

/** Cuerpo de MailerLite de una inscripción a clases: el mismo para el formulario y para la recuperación. */
export const cuerpoClases = (d: { email: string; nombre?: string; temas: string[] }, groupId: string) => {
  const campos: Record<string, string> = {};
  if (d.temas.length) campos.tema_clase = d.temas.join(", ");
  if (d.nombre) campos.name = d.nombre;
  const cuerpo: Record<string, unknown> = { email: d.email, groups: [groupId] };
  if (Object.keys(campos).length) cuerpo.fields = campos;
  return cuerpo;
};

/** Manda al grupo de clases. Si un campo aún no existe, registra el correo igual y sin los campos. */
export const enviarAClases = async (apiKey: string, cuerpo: Record<string, unknown>): Promise<boolean> => {
  const enviar = (c: Record<string, unknown>) =>
    fetchMailerLite(ML_SUSCRIPTORES, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(c),
    });
  let res = await enviar(cuerpo).catch(() => undefined);
  if (res?.status === 422 && cuerpo.fields) {
    const { fields: _omitido, ...sinCampos } = cuerpo;
    res = await enviar(sinCampos).catch(() => undefined);
  }
  if (res?.ok || res?.status === 409) return true;
  console.error(`[clases] Error MailerLite ${res?.status ?? "sin respuesta"}`);
  return false;
};

/** Quita del grupo de clases, sin borrar al suscriptor. */
const sacarDeMailerLite = async (apiKey: string, groupId: string, email: string) => {
  const init = { headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" }, signal: AbortSignal.timeout(4000) };
  try {
    const r = await fetchMailerLite(`${ML_SUSCRIPTORES}/${encodeURIComponent(email)}`, init);
    const id = r.ok ? (await r.json())?.data?.id : undefined;
    if (id) await fetchMailerLite(`${ML_SUSCRIPTORES}/${id}/groups/${groupId}`, { ...init, method: "DELETE" });
  } catch (e) {
    console.warn("[clases] No se pudo sacar del grupo a un envío marcado", e);
  }
};

/**
 * El robot suele entrar primero por el inicio, solo con el correo, y enseguida por /clases con el resto. Si el segundo
 * paso lo delata, se deshace el primero. Solo toca un contacto creado hace menos de una hora y sin cuenta: a quien ya
 * estaba antes no se le quita nada.
 */
const sacarDeLaLista = async (db: Db, email: string, evento: string, ml: { apiKey: string; groupId: string }) => {
  const [c] = await db`
    select id from contactos where email = ${email} and usuario_id is null and created_at > now() - interval '1 hour'`;
  if (!c) return;
  await db`delete from inscripciones where contacto_id = ${c.id} and evento = ${evento}`;
  await db`
    update eventos_funnel set mailerlite_pendiente = null, detalle = detalle || '{"sospecha": true}'::jsonb
    where contacto_id = ${c.id}`;
  if (ml.apiKey && ml.groupId) await sacarDeMailerLite(ml.apiKey, ml.groupId, email);
};

/**
 * true: el envío quedó apartado y no sigue. false: es de una persona, o no se pudo apartar (nunca se pierde a nadie).
 * Un correo ya marcado sigue apartado si vuelve solo con el correo; con nombre y sin señales, entra.
 */
export const apartarSiEsRobot = async (
  db: Db, s: Sospecha, origen: Origen, ml: { apiKey: string; groupId: string },
): Promise<boolean> => {
  try {
    if (!(await hayTablaSospechosos(db))) return false;
    const email = s.email.trim().toLowerCase();
    const evento = s.evento?.slug ?? "";
    if (!s.motivos.length) {
      if (s.nombre) {
        await db`update inscripciones_sospechosas set recuperada_at = now() where email = ${email} and recuperada_at is null`;
        return false;
      }
      const marcado = await db`
        update inscripciones_sospechosas set intentos = intentos + 1, updated_at = now()
        where email = ${email} and recuperada_at is null returning id`;
      return marcado.length > 0;
    }
    await db`
      insert into inscripciones_sospechosas
        (email, evento, titulo, nombre, temas, propuesta, motivos, casilla, pagina, utm_source, utm_medium, utm_campaign)
      values (${email}, ${evento}, ${s.evento?.titulo ?? null}, ${s.nombre ?? null}, ${arreglo(s.temas)}::text[], ${s.propuesta ?? null},
        ${arreglo(s.motivos)}::text[], ${s.casilla}, ${origen.pagina ?? null}, ${origen.utm_source ?? null},
        ${origen.utm_medium ?? null}, ${origen.utm_campaign ?? null})
      on conflict (email, evento) do update set
        nombre = coalesce(excluded.nombre, inscripciones_sospechosas.nombre),
        temas = case when cardinality(excluded.temas) > 0 then excluded.temas else inscripciones_sospechosas.temas end,
        propuesta = coalesce(excluded.propuesta, inscripciones_sospechosas.propuesta),
        motivos = array(select distinct unnest(inscripciones_sospechosas.motivos || excluded.motivos)),
        intentos = inscripciones_sospechosas.intentos + 1, recuperada_at = null, updated_at = now()`;
    await sacarDeLaLista(db, email, evento, ml).catch((e) => console.warn("[clases] No se pudo deshacer el primer paso", e));
    return true;
  } catch (e) {
    console.error("[clases] No se pudo apartar un envío sospechoso", e);
    return false;
  }
};

export interface FilaSospechosa {
  id: string;
  email: string;
  nombre: string | null;
  evento: string;
  titulo: string | null;
  motivos: Motivo[];
  cuando: string;
}

export const listarSospechosos = async (db: Db): Promise<{ total: number; filas: FilaSospechosa[] } | undefined> => {
  if (!(await hayTablaSospechosos(db))) return undefined;
  const filas = await db`
    select id, email, nombre, evento, titulo, motivos, count(*) over ()::int as total,
      to_char(created_at at time zone 'America/Bogota', 'DD/MM HH24:MI') as cuando
    from inscripciones_sospechosas where recuperada_at is null order by created_at desc limit 100`;
  return { total: (filas[0]?.total as number) ?? 0, filas: filas as unknown as FilaSospechosa[] };
};

/** Pablo dice que era una persona: hace lo mismo que habría hecho el formulario. */
export const recuperar = async (db: Db, id: string, ml: { apiKey: string; groupId: string }): Promise<boolean> => {
  const [f] = await db`select * from inscripciones_sospechosas where id = ${id} and recuperada_at is null`;
  if (!f) return false;
  const email = f.email as string;
  const nombre = (f.nombre as string) ?? undefined;
  const temas = (f.temas as string[]) ?? [];
  const propuesta = (f.propuesta as string) ?? undefined;
  const evento = f.evento ? { slug: f.evento as string, titulo: (f.titulo as string) ?? (f.evento as string) } : undefined;
  const cuerpo = ml.apiKey && ml.groupId ? cuerpoClases({ email, nombre, temas }, ml.groupId) : undefined;
  const hecho = await anotar(db, {
    email, nombre, tipo: evento ? "inscripcion" : "correo", formulario: "clases",
    detalle: { evento: evento?.slug, temas, propuesta, recuperada: true }, mailerlite: cuerpo,
  }, {
    pagina: (f.pagina as string) ?? undefined, utm_source: (f.utm_source as string) ?? undefined,
    utm_medium: (f.utm_medium as string) ?? undefined, utm_campaign: (f.utm_campaign as string) ?? undefined,
  });
  if (!hecho || (evento && !(await inscribir(db, { email, evento, temas, propuesta })))) return false;
  // Si MailerLite no responde, queda pendiente y se reintenta con el siguiente formulario.
  if (cuerpo && (await enviarAClases(ml.apiKey, cuerpo))) await marcarEnviado(db, hecho);
  await registrarAutorizacion(email, f.casilla as Parameters<typeof registrarAutorizacion>[1]);
  await db`update inscripciones_sospechosas set recuperada_at = now() where id = ${id}`;
  return true;
};
