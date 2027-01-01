// Impulsores, piloto Los primeros 10 (Notion, Product · Qué falta para lanzar LuciRMe, 1 ene 2027; db/050).
// Diez cupos sin costo, uno por cuenta. El código de cada negocio es el código de invitación de su cuenta, así los
// registros y el primer paso salen de referidos. Recibe la conexión como parámetro para probarse con una base local.
import type { Db } from "./cuenta-datos.ts";
import { abrirHasta, GRACIA_PREMIUM } from "./premium.ts";
import { hoyBogota, sumarDias, sumarMeses } from "./pagos-teams.ts";

export const RUTA_IMPULSORES = "/comunidad/impulsores";
export const CUPOS = 10;
/** Horas para terminar los pasos antes de que el cupo pase a otra persona. */
export const PLAZO_HORAS = 48;
export const MAX_FOTOS = 4;
export const CAMPANA_VITRINA = "vitrina";
export const REDES_VITRINA = { instagram: "Instagram", tiktok: "TikTok", facebook: "Facebook" } as const;
export type RedVitrina = keyof typeof REDES_VITRINA;

export const enlaceVitrina = (origen: string, codigo: string) =>
  `${origen}/?ref=${codigo}&utm_source=invitacion&utm_medium=referido&utm_campaign=${CAMPANA_VITRINA}`;

const linea = (v: unknown, largo: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, largo) : "");

/** Solo direcciones https con dominio de verdad. Escrita sin https se completa. Vacío si no sirve. */
export const enlaceSeguro = (v: unknown, largo = 200): string => {
  let t = typeof v === "string" ? v.trim() : "";
  if (!t || /\s/.test(t)) return "";
  if (!/^[a-z][a-z0-9+.-]*:/i.test(t)) t = `https://${t}`;
  try {
    const u = new URL(t);
    if (u.protocol !== "https:" || !u.hostname.includes(".") || u.username || u.password) return "";
    return u.href.length <= largo ? u.href : "";
  } catch {
    return "";
  }
};

const DOMINIOS: [RedVitrina, string[]][] = [
  ["instagram", ["instagram.com"]],
  ["tiktok", ["tiktok.com"]],
  ["facebook", ["facebook.com", "fb.watch"]],
];
/** De qué red es el enlace del post. Nada si no es de Instagram, TikTok o Facebook. */
export const redDe = (url: string): RedVitrina | undefined => {
  try {
    const host = new URL(url).hostname;
    return DOMINIOS.find(([, ds]) => ds.some((d) => host === d || host.endsWith(`.${d}`)))?.[0];
  } catch {
    return undefined;
  }
};

export interface Negocio { nombre: string; vende: string; paraQuien: string; enlace: string; instagram: string }

/** Los datos del negocio ya limpios, o el campo que falta. */
export const leerNegocio = (b: Record<string, unknown>): { datos: Negocio } | { falta: keyof Negocio } => {
  const datos = {
    nombre: linea(b.nombre, 60),
    vende: linea(b.vende, 100),
    paraQuien: linea(b.paraQuien, 100),
    enlace: enlaceSeguro(b.enlace),
    instagram: linea(b.instagram, 40).replace(/^@/, ""),
  };
  if (datos.nombre.length < 2) return { falta: "nombre" };
  if (datos.vende.length < 2) return { falta: "vende" };
  if (datos.paraQuien.length < 2) return { falta: "paraQuien" };
  if (!datos.enlace) return { falta: "enlace" };
  if (datos.instagram && !/^[A-Za-z0-9._]{1,30}$/.test(datos.instagram)) return { falta: "instagram" };
  return { datos };
};

const hayTabla = async (db: Db, nombre: string) => (await db`select to_regclass(${nombre}) is not null as hay`)[0]?.hay === true;
export const hayImpulsores = (db: Db) => hayTabla(db, "impulsores");

/** Cupos libres. Ocupan cupo quienes ya enviaron o están publicados, y quienes empezaron hace menos de 48 horas. */
export const cuposLibres = async (db: Db, sinContar = "00000000-0000-0000-0000-000000000000") => {
  const [f] = await db`
    select count(*)::int as n from impulsores
    where usuario_id <> ${sinContar} and (estado in ('enviado', 'publicado')
      or (estado = 'inscrito' and cupo_desde > now() - make_interval(hours => ${PLAZO_HORAS})))`;
  return Math.max(0, CUPOS - ((f?.n as number) ?? 0));
};

export interface Ficha { id: string; codigo: string; nombre: string; vende: string; paraQuien: string; enlace: string; instagram: string; video: string }

const aFicha = (f: any): Ficha => ({
  id: f.id, codigo: f.codigo ?? "", nombre: f.nombre, vende: f.vende ?? "", paraQuien: f.para_quien,
  enlace: f.enlace, instagram: f.instagram, video: f.video_url ?? "",
});

/** Las fichas publicadas, en el orden en que salieron. */
export const leerVitrina = async (db: Db): Promise<Ficha[]> =>
  (await db`
    select i.id, i.nombre, i.para_quien, i.enlace, i.instagram, i.video_url, o.nombre as vende, u.codigo_invitacion as codigo
    from impulsores i join usuarios u on u.id = i.usuario_id left join impulsor_ofertas o on o.impulsor_id = i.id
    where i.estado = 'publicado' order by i.publicado_at`).map(aFicha);

export interface MiFicha extends Ficha {
  estado: "inscrito" | "enviado" | "publicado" | "retirado";
  fotos: number;
  red?: RedVitrina;
  postUrl: string;
  historia: boolean;
  /** Cuándo se libera el cupo si no termina. */
  venceAt?: string;
  enviadoAt?: string;
  premiumHasta?: string;
}

export const miFicha = async (db: Db, usuarioId: string): Promise<MiFicha | undefined> => {
  const [f] = await db`
    select i.id, i.nombre, i.para_quien, i.enlace, i.instagram, i.video_url, o.nombre as vende, u.codigo_invitacion as codigo,
      i.estado, i.fotos, i.red, i.post_url, i.historia, i.enviado_at,
      (i.cupo_desde + make_interval(hours => ${PLAZO_HORAS})) as vence_at, to_char(i.premium_hasta, 'YYYY-MM-DD') as premium_hasta
    from impulsores i join usuarios u on u.id = i.usuario_id left join impulsor_ofertas o on o.impulsor_id = i.id
    where i.usuario_id = ${usuarioId}`;
  if (!f) return undefined;
  const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : undefined);
  return {
    ...aFicha(f), estado: f.estado, fotos: f.fotos, red: f.red ?? undefined, postUrl: f.post_url ?? "", historia: Boolean(f.historia),
    venceAt: f.estado === "inscrito" ? iso(f.vence_at) : undefined, enviadoAt: iso(f.enviado_at), premiumHasta: f.premium_hasta ?? undefined,
  };
};

export type Resultado = "guardado" | "sin-cupos" | "publicado" | "no-existe";

/** Paso 2. Crea o cambia la ficha. Una ficha publicada no se cambia sola: pasa por Pablo. */
export const guardarNegocio = async (db: Db, usuarioId: string, n: Negocio, version: string): Promise<Resultado> => {
  const [previa] = await db`
    select estado, (cupo_desde > now() - make_interval(hours => ${PLAZO_HORAS})) as vigente from impulsores where usuario_id = ${usuarioId}`;
  if (previa?.estado === "publicado") return "publicado";
  const conCupo = previa && (previa.estado === "enviado" || (previa.estado === "inscrito" && previa.vigente));
  if (!conCupo && (await cuposLibres(db, usuarioId)) === 0) return "sin-cupos";
  const estado = previa?.estado === "enviado" ? "enviado" : "inscrito";
  const [f] = await db`
    insert into impulsores (usuario_id, nombre, para_quien, enlace, instagram, autorizo_version, estado)
    values (${usuarioId}, ${n.nombre}, ${n.paraQuien}, ${n.enlace}, ${n.instagram}, ${version}, ${estado})
    on conflict (usuario_id) do update set nombre = excluded.nombre, para_quien = excluded.para_quien, enlace = excluded.enlace,
      instagram = excluded.instagram, autorizo_version = excluded.autorizo_version, estado = excluded.estado,
      cupo_desde = case when ${Boolean(conCupo)} then impulsores.cupo_desde else now() end
    returning id`;
  await db`
    insert into impulsor_ofertas (impulsor_id, nombre) values (${f.id}, ${n.vende})
    on conflict (impulsor_id) do update set nombre = excluded.nombre`;
  return "guardado";
};

/** Pasos 3 a 5. El enlace del post y que la historia quedó publicada. Desde aquí corren las 24 horas de Pablo. */
export const guardarPublicaciones = async (db: Db, usuarioId: string, red: RedVitrina, postUrl: string): Promise<Resultado> => {
  const [previa] = await db`
    select estado, (cupo_desde > now() - make_interval(hours => ${PLAZO_HORAS})) as vigente from impulsores where usuario_id = ${usuarioId}`;
  if (!previa || previa.estado === "retirado") return "no-existe";
  if (previa.estado === "publicado") return "publicado";
  if (previa.estado === "inscrito" && !previa.vigente && (await cuposLibres(db, usuarioId)) === 0) return "sin-cupos";
  await db`
    update impulsores set red = ${red}, post_url = ${postUrl}, historia = true, estado = 'enviado',
      enviado_at = coalesce(enviado_at, now()) where usuario_id = ${usuarioId}`;
  return "guardado";
};

/** La persona retira su ficha cuando quiera. Devuelve el id y cuántas fotos hay que borrar. */
export const retirarPropia = async (db: Db, usuarioId: string) => {
  const [previa] = await db`select id, fotos from impulsores where usuario_id = ${usuarioId}`;
  if (!previa) return undefined;
  await db`update impulsores set estado = 'retirado', fotos = 0 where id = ${previa.id}`;
  return { id: previa.id as string, fotos: previa.fotos as number };
};

export const publicarFicha = async (db: Db, id: string, video: string) => {
  const f = await db`
    update impulsores set estado = 'publicado', video_url = ${video || null}, publicado_at = coalesce(publicado_at, now())
    where id = ${id} and estado in ('enviado', 'publicado') returning id`;
  return f.length > 0;
};

export const ocultarFicha = async (db: Db, id: string) => {
  await db`update impulsores set estado = 'retirado' where id = ${id}`;
};

export type ResultadoRegalo = "regalado" | "ya" | "con-polar" | "no-existe";

/** Un mes de Premium de regalo, una sola vez por ficha. Se suma a lo que ya tenga pagado. Con Polar activo no se toca. */
export const regalarMes = async (db: Db, id: string, hoy = hoyBogota()): Promise<ResultadoRegalo> => {
  const [i] = await db`select usuario_id, premium_hasta from impulsores where id = ${id}`;
  if (!i) return "no-existe";
  if (i.premium_hasta) return "ya";
  const [x] = await db`
    select proveedor, to_char(pagado_hasta, 'YYYY-MM-DD') as pagado_hasta, cancelada_at is not null as cancelada
    from premium_personas where usuario_id = ${i.usuario_id}`;
  if (x?.proveedor === "polar" && !x.cancelada) return "con-polar";
  const vigente = x?.pagado_hasta && x.pagado_hasta >= hoy ? (x.pagado_hasta as string) : undefined;
  const hasta = sumarDias(sumarMeses(vigente ? sumarDias(vigente, 1) : hoy, 1), -1);
  const pago = `regalo:impulsor:${id}`;
  const nuevo = await db`
    insert into premium_pagos (id, usuario_id, proveedor, meses, monto, moneda, referencia, pagado_hasta)
    values (${pago}, ${i.usuario_id}, 'regalo', 1, 0, 'PTS', 'impulsor', ${hasta}::date)
    on conflict (id) do nothing returning id`;
  if (nuevo.length) {
    await db`
      insert into premium_personas (usuario_id, proveedor, pagado_hasta) values (${i.usuario_id}, 'puntos', ${hasta}::date)
      on conflict (usuario_id) do update set proveedor = 'puntos', pagado_hasta = excluded.pagado_hasta,
        cancelada_at = null, motivo_cancelacion = null, updated_at = now()`;
    await abrirHasta(db, i.usuario_id as string, sumarDias(hasta, GRACIA_PREMIUM), `premium:${pago}`);
  }
  await db`update impulsores set premium_hasta = ${hasta}::date where id = ${id}`;
  return "regalado";
};

export type TipoConteo = "visita" | "boton" | "compartida";

/** Suma una visita, un toque o una compartida al negocio publicado o por publicar de ese código. */
export const anotarConteo = async (db: Db, codigo: string, tipo: TipoConteo) => {
  await db`
    insert into impulsor_conteo (impulsor_id, tipo, n)
    select i.id, ${tipo}, 1 from impulsores i join usuarios u on u.id = i.usuario_id
    where u.codigo_invitacion = ${codigo.toLowerCase()} and i.estado in ('enviado', 'publicado')
    on conflict (impulsor_id, tipo, dia) do update set n = impulsor_conteo.n + 1`;
};

export interface Cifras { visitas: number; toques: number; compartidas: number; registros: number; primerPaso: number }

/** Lo que trajo cada negocio. Registros y primer paso salen de las invitaciones de su cuenta desde que tiene ficha. */
export const cifrasDe = async (db: Db, id: string): Promise<Cifras> => {
  const conteo = await db`select tipo, sum(n)::int as n from impulsor_conteo where impulsor_id = ${id} group by tipo`;
  const de = (t: TipoConteo) => (conteo.find((c) => c.tipo === t)?.n as number) ?? 0;
  const [r] = await db`
    select count(*)::int as registros,
      count(*) filter (where exists (select 1 from avance_eventos a where a.usuario_id = r.referido_id and a.tipo = 'paso'))::int as pasos
    from referidos r join impulsores i on i.usuario_id = r.aliado_id
    where i.id = ${id} and r.created_at >= i.created_at`;
  return { visitas: de("visita"), toques: de("boton"), compartidas: de("compartida"), registros: r?.registros ?? 0, primerPaso: r?.pasos ?? 0 };
};

export interface Fila extends MiFicha { correo: string; cifras: Cifras }

/** La cola de Pablo: primero lo que espera por él, lo más viejo arriba. */
export const colaImpulsores = async (db: Db): Promise<Fila[]> => {
  const filas = await db`
    select i.usuario_id, u.email from impulsores i join usuarios u on u.id = i.usuario_id
    order by case i.estado when 'enviado' then 0 when 'publicado' then 1 when 'inscrito' then 2 else 3 end, i.enviado_at nulls last, i.created_at
    limit 50`;
  const salida: Fila[] = [];
  for (const f of filas) {
    const ficha = await miFicha(db, f.usuario_id as string);
    if (ficha) salida.push({ ...ficha, correo: f.email as string, cifras: await cifrasDe(db, ficha.id) });
  }
  return salida;
};
