// Detector de atípicos (Reglas LuciRMe sección 3, 9 dic 2026). Los puntos entran al instante. Solo se congelan
// los puntos atípicos; Pablo los libera o los revoca. Los límites son estimaciones iniciales que se afinan con casos reales.
// No se detecta todavía: varias cuentas desde el mismo dispositivo o red, porque el sitio no guarda dispositivo ni red.
import type { Db } from "./cuenta-datos.ts";
import { PUNTOS_POR_INVITADO, saldoCrudo } from "./puntos.ts";

export const LIMITES = {
  invitacionesPorDia: 5,
  primerPasoSegundos: 30,
  // Más de esta parte de las personas invitadas, ya maduras, sin actividad después del primer paso.
  sinActividadFraccion: 0.7,
  sinActividadMinInvitados: 5,
  madurezHoras: 48,
  correosConMismoPatron: 3,
  // Canje grande justo después de un pico: desde cuántos puntos y qué parte llegó en las últimas 24 horas.
  canjeGrandePuntos: 1700,
  picoFraccion: 0.3,
} as const;

type Origen = "invitacion" | "redes";

/** Congela puntos. Lo que ya se liberó o revocó no se vuelve a congelar. Devuelve cuántos puntos nuevos quedaron congelados. */
export const congelar = async (db: Db, usuarioId: string, origen: Origen, referencias: string[], motivo: string) => {
  let nuevos = 0;
  for (const referencia of new Set(referencias)) {
    const f = await db`
      insert into puntos_congelados (usuario_id, origen, referencia, motivo) values (${usuarioId}, ${origen}, ${referencia}, ${motivo})
      on conflict (origen, referencia) do nothing returning id`;
    nuevos += f.length;
  }
  return nuevos;
};

const diaColombia = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
// ana.perez+1@x.co y ana.perez2@x.co comparten patrón: se quitan puntos, etiqueta y números.
export const patronDeCorreo = (email: string) => email.split("@")[0].split("+")[0].toLowerCase().replace(/[.\d_-]/g, "");

interface Invitado { id: string; creadaEn: Date; correo: string; cuentaEn: Date; primerPaso: Date; eventos: number; yaRevisado: boolean }

const invitadosDe = async (db: Db, aliadoId: string): Promise<Invitado[]> => {
  const filas = await db`
    select r.referido_id as id, r.created_at, u.email, u.created_at as cuenta_en,
      (select min(a.created_at) from avance_eventos a where a.usuario_id = r.referido_id and a.tipo = 'paso') as primer_paso,
      (select count(*)::int from avance_eventos a where a.usuario_id = r.referido_id) as eventos,
      exists (select 1 from puntos_congelados c where c.origen = 'invitacion' and c.referencia = r.referido_id) as ya_revisado
    from referidos r join usuarios u on u.id = r.referido_id where r.aliado_id = ${aliadoId}`;
  // Solo cuentan las personas que ya hicieron su primer paso.
  return filas.filter((f) => f.primer_paso).map((f) => ({
    id: f.id as string, creadaEn: new Date(f.created_at), correo: f.email as string, cuentaEn: new Date(f.cuenta_en),
    primerPaso: new Date(f.primer_paso), eventos: f.eventos as number, yaRevisado: f.ya_revisado as boolean,
  }));
};

/** Revisa las invitaciones de una persona y congela las atípicas. Devuelve los puntos congelados ahora. */
export const revisarInvitaciones = async (db: Db, aliadoId: string) => {
  const todos = await invitadosDe(db, aliadoId);
  // Lo que Pablo ya liberó o revocó no se vuelve a juzgar con las mismas señales.
  const lista = todos.filter((i) => !i.yaRevisado);
  const marcas = new Map<string, string>();
  const marcar = (ids: string[], motivo: string) => ids.forEach((id) => marcas.has(id) || marcas.set(id, motivo));

  const porDia = new Map<string, Invitado[]>();
  for (const i of todos) porDia.set(diaColombia(i.creadaEn), [...(porDia.get(diaColombia(i.creadaEn)) ?? []), i]);
  for (const g of porDia.values()) if (g.length > LIMITES.invitacionesPorDia) marcar(g.filter((i) => lista.includes(i)).map((i) => i.id), "mas-de-5-invitaciones-en-un-dia");

  const porPatron = new Map<string, Invitado[]>();
  for (const i of todos) porPatron.set(patronDeCorreo(i.correo), [...(porPatron.get(patronDeCorreo(i.correo)) ?? []), i]);
  for (const g of porPatron.values()) if (g.length >= LIMITES.correosConMismoPatron) marcar(g.filter((i) => lista.includes(i)).map((i) => i.id), "correos-con-el-mismo-patron");

  for (const i of lista) {
    if (i.primerPaso.getTime() - i.cuentaEn.getTime() < LIMITES.primerPasoSegundos * 1000) marcar([i.id], "primer-paso-en-menos-de-30-segundos");
  }

  const maduros = todos.filter((i) => Date.now() - i.primerPaso.getTime() > LIMITES.madurezHoras * 3600 * 1000);
  const quietos = maduros.filter((i) => i.eventos <= 1);
  if (maduros.length >= LIMITES.sinActividadMinInvitados && quietos.length / maduros.length > LIMITES.sinActividadFraccion) {
    marcar(quietos.filter((i) => lista.includes(i)).map((i) => i.id), "mas-del-70-por-ciento-sin-actividad-despues");
  }

  let puntos = 0;
  for (const motivo of new Set(marcas.values())) {
    const ids = [...marcas].filter(([, m]) => m === motivo).map(([id]) => id);
    puntos += (await congelar(db, aliadoId, "invitacion", ids, motivo)) * PUNTOS_POR_INVITADO;
  }
  return puntos;
};

/** Mismo pantallazo en dos cuentas o mismo comentario en dos cuentas: se congelan las filas de las dos. */
export const revisarRedes = async (db: Db, usuarioId: string) => {
  const mias = await db`select id, huella, referencia from puntos_redes where usuario_id = ${usuarioId}`;
  let congeladas = 0;
  for (const m of mias) {
    const copias = await db`
      select id, usuario_id, huella = ${m.huella} as misma_huella from puntos_redes
      where id <> ${m.id} and usuario_id <> ${usuarioId}
        and ((${m.huella}::text is not null and huella = ${m.huella}) or (${m.referencia}::text is not null and referencia = ${m.referencia}))`;
    for (const c of copias) {
      const motivo = c.misma_huella ? "mismo-pantallazo-en-dos-cuentas" : "codigo-de-comentario-repetido";
      congeladas += await congelar(db, usuarioId, "redes", [m.id as string], motivo);
      congeladas += await congelar(db, c.usuario_id as string, "redes", [c.id as string], motivo);
    }
  }
  return congeladas;
};

/**
 * Canje grande justo después de un pico de invitaciones: congela las invitaciones de las últimas 24 horas.
 * Devuelve true si congeló algo y el canje debe esperar a Pablo.
 */
export const revisarCanjeGrande = async (db: Db, aliadoId: string, costo: number) => {
  if (costo < LIMITES.canjeGrandePuntos) return false;
  const recientes = (await invitadosDe(db, aliadoId)).filter((i) => !i.yaRevisado && Date.now() - i.creadaEn.getTime() < 24 * 3600 * 1000);
  if (recientes.length * PUNTOS_POR_INVITADO < costo * LIMITES.picoFraccion) return false;
  return (await congelar(db, aliadoId, "invitacion", recientes.map((i) => i.id), "canje-grande-despues-de-un-pico")) > 0;
};

/** Revisión completa de una persona, para correrla cuando entra algo nuevo en su saldo. */
export const revisarPersona = async (db: Db, usuarioId: string) => (await revisarInvitaciones(db, usuarioId)) + (await revisarRedes(db, usuarioId));

/** Quién invitó a esta persona, para revisar sus invitaciones cuando ella hace su primer paso. */
export const aliadoDe = async (db: Db, referidoId: string) =>
  ((await db`select aliado_id from referidos where referido_id = ${referidoId}`)[0]?.aliado_id as string | undefined);

export interface Congelado { id: string; usuarioId: string; correo: string; origen: Origen; motivo: string; puntos: number; creadoEn: string }

/** Lo que espera a Pablo, lo más viejo primero. */
export const pendientes = async (db: Db): Promise<Congelado[]> => {
  const filas = await db`
    select c.id, c.usuario_id, u.email, c.origen, c.motivo, c.created_at,
           case when c.origen = 'redes' then coalesce(p.puntos, 0) else ${PUNTOS_POR_INVITADO}::int end as puntos
    from puntos_congelados c join usuarios u on u.id = c.usuario_id
    left join puntos_redes p on c.origen = 'redes' and p.id = c.referencia
    where c.estado = 'congelado' order by c.created_at`;
  return filas.map((f) => ({ id: f.id, usuarioId: f.usuario_id, correo: f.email, origen: f.origen, motivo: f.motivo, puntos: f.puntos, creadoEn: String(f.created_at) }));
};

/**
 * Pablo libera (vuelven a contar) o revoca (dejan de contar para siempre). Si ya se canjearon y revocar deja el saldo en
 * negativo, se revoca el acceso de los canjes más recientes hasta que el saldo cuadre.
 */
export const resolver = async (db: Db, id: string, decision: "liberar" | "revocar") => {
  const estado = decision === "liberar" ? "liberado" : "revocado";
  const f = await db`
    update puntos_congelados set estado = ${estado}, resuelto_at = now() where id = ${id} and estado = 'congelado' returning usuario_id`;
  if (!f[0]) return { ok: false as const, canjesRevocados: [] as string[] };
  return { ok: true as const, canjesRevocados: decision === "revocar" ? await revocarCanjesSinRespaldo(db, f[0].usuario_id as string) : [] };
};

const revocarCanjesSinRespaldo = async (db: Db, usuarioId: string) => {
  const clerk = (await db`select clerk_user_id from usuarios where id = ${usuarioId}`)[0]?.clerk_user_id as string;
  const revocados: string[] = [];
  for (;;) {
    const s = await saldoCrudo(db, clerk);
    if (s.invitacion >= 0 && s.aprendizaje >= 0 && s.redes >= 0) return revocados;
    const ultimo = (await db`
      select numero, contenido_slug from canjes where usuario_id = ${usuarioId} and revocado_at is null order by numero desc limit 1`)[0];
    if (!ultimo) return revocados;
    await db`update canjes set revocado_at = now() where usuario_id = ${usuarioId} and numero = ${ultimo.numero}`;
    await db`update derechos set hasta = now() where usuario_id = ${usuarioId} and contenido_slug = ${ultimo.contenido_slug} and origen = 'invitacion'`;
    revocados.push(ultimo.contenido_slug as string);
  }
};
