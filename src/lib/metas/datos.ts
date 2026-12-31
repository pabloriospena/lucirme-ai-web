// Lo que cada cuenta guarda en Metas y propósitos. Recibe la conexión como parámetro para probarse con una base local.
// Con plan de pareja o familia, lo marcado como compartido lo ven y lo llenan todos los del mismo pase.
import type { Db } from "../cuenta-datos.ts";
import { PLANES, tipoDe, type ClavePlan } from "./catalogo.ts";
import { tienePlus } from "../plus-acceso.ts";
import {
  diasEntre, esDia, limpiar, planVigente, validarCantidad, validarDatos,
  type Avance, type Estado, type Item, type PlanActivo,
} from "./estado.ts";

export const hayMetas = async (db: Db) => (await db`select to_regclass('metas_items') is not null as hay`)[0]?.hay === true;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const esId = (s: unknown): s is string => typeof s === "string" && UUID.test(s);
const SIN_PASE = "00000000-0000-0000-0000-000000000000";
/** Avances por meta o propósito, para que nadie llene la base. */
const TOPE_AVANCES = 3000;
const TOPE_IMPORTADOS = 1000;
/** Metas y propósitos que se pueden dejar armados antes de pagar. */
const TOPE_BORRADORES = 30;

/** El pase que la cuenta pagó o activó con un código, si está vigente. */
export const paseReal = async (db: Db, usuarioId: string, hoy: string) => {
  if (!planVigente(hoy)) return undefined;
  const [f] = await db`select p.id, p.plan, p.codigo, p.nombres, m.titular from metas_miembros m join metas_pases p on p.id = m.pase_id
    where m.usuario_id = ${usuarioId} and p.estado = 'aprobada'`;
  return f as { id: string; plan: ClavePlan; codigo: string; nombres: string[]; titular: boolean } | undefined;
};

/**
 * El pase que vale hoy. Sin uno propio, Premium Plus da el plan Personal mientras esté activo. No es una fila de
 * metas_pases, así que no se puede compartir ni queda nada que borrar cuando termina.
 */
export const paseDe = async (db: Db, usuarioId: string, hoy: string) => {
  const propio = await paseReal(db, usuarioId, hoy);
  if (propio || !planVigente(hoy) || !(await tienePlus(db, usuarioId))) return propio;
  return { id: SIN_PASE, plan: "personal" as ClavePlan, codigo: "", nombres: [] as string[], titular: true };
};

const nombreDe = async (db: Db, usuarioId: string): Promise<string> =>
  (await db`select nombre from metas_perfil where usuario_id = ${usuarioId}`)[0]?.nombre ?? "";

export const guardarNombre = async (db: Db, usuarioId: string, nombre: string) => {
  const n = limpiar(nombre, 30);
  await db`insert into metas_perfil (usuario_id, nombre) values (${usuarioId}, ${n})
    on conflict (usuario_id) do update set nombre = excluded.nombre, actualizado_at = now()`;
};

/** Con quiénes comparte la cuenta. Vacío sin plan de pareja o familia. */
const compartenCon = (pase: { id: string; plan: ClavePlan } | undefined) => (pase && PLANES[pase.plan].asientos > 1 ? pase.id : SIN_PASE);

export const leerEstado = async (db: Db, usuarioId: string, hoy: string): Promise<Estado> => {
  const pase = await paseDe(db, usuarioId, hoy);
  const grupo = compartenCon(pase);
  const items = await db`select id, usuario_id, datos, compartida from metas_items
    where usuario_id = ${usuarioId} or (compartida and usuario_id in (select usuario_id from metas_miembros where pase_id = ${grupo}))
    order by creado_at, id`;
  const avances = items.length
    ? await db`select a.id, a.item_id, a.usuario_id, a.cantidad, a.quien, a.dia::text as dia from metas_avances a
        join metas_items i on i.id = a.item_id
        where i.usuario_id = ${usuarioId} or (i.compartida and i.usuario_id in (select usuario_id from metas_miembros where pase_id = ${grupo}))
        order by a.creado_at, a.id`
    : [];
  const porItem = new Map<string, Avance[]>();
  for (const a of avances) {
    const lista = porItem.get(a.item_id) ?? [];
    lista.push({ id: a.id, cantidad: Number(a.cantidad), quien: a.quien, dia: a.dia, mio: a.usuario_id === usuarioId });
    porItem.set(a.item_id, lista);
  }

  let plan: PlanActivo | null = null;
  if (pase) {
    const miembros = await db`select m.usuario_id, coalesce(p.nombre, '') as nombre from metas_miembros m
      left join metas_perfil p on p.usuario_id = m.usuario_id where m.pase_id = ${pase.id} order by m.creado_at`;
    plan = {
      id: pase.plan,
      ...(pase.id === SIN_PASE && { plus: true }),
      titular: pase.titular,
      codigo: pase.titular && PLANES[pase.plan].asientos > 1 ? pase.codigo : null,
      miembros: miembros.map((m) => ({ nombre: m.nombre || "Alguien", yo: m.usuario_id === usuarioId })),
      nombres: Array.isArray(pase.nombres) ? pase.nombres : [],
    };
  }
  // Códigos que la persona pagó y nadie ha activado.
  const regalos = await db`select codigo, plan from metas_pases p where comprador_id = ${usuarioId} and estado = 'aprobada'
    and not exists (select 1 from metas_miembros m where m.pase_id = p.id) order by creado_at desc`;

  return {
    nombre: await nombreDe(db, usuarioId),
    borradores: items.filter((f) => f.datos.borrador && f.usuario_id === usuarioId).map((f) => validarDatos(f.datos)).filter((d) => d !== null),
    items: items.filter((f) => !f.datos.borrador).map((f): Item => ({
      ...f.datos,
      ...validarDatos(f.datos),
      ideas: Array.isArray(f.datos.ideas) ? f.datos.ideas : [],
      id: f.id,
      compartida: f.compartida,
      mia: f.usuario_id === usuarioId,
      avances: porItem.get(f.id) ?? [],
    })),
    plan,
    regalos: regalos.map((r) => ({ codigo: r.codigo, plan: r.plan })),
  };
};

/** Entra a un pase. Si es otro grupo, lo que estaba compartido vuelve a ser privado. */
export const entrarAlPase = async (db: Db, usuarioId: string, paseId: string, titular: boolean) => {
  await db`update metas_items set compartida = false where usuario_id = ${usuarioId} and compartida
    and not exists (select 1 from metas_miembros where usuario_id = ${usuarioId} and pase_id = ${paseId})`;
  await db`insert into metas_miembros (usuario_id, pase_id, titular) values (${usuarioId}, ${paseId}, ${titular})
    on conflict (usuario_id) do update set pase_id = excluded.pase_id, titular = excluded.titular, creado_at = now()`;
};

/**
 * Reconoce por el correo del pago a quien pagó y no tiene el pase en su cuenta, por ejemplo con un enlace de Wompi
 * cargado a mano o después de borrar la cuenta. Solo con correos verificados.
 */
export const reclamar = async (db: Db, usuarioId: string, correos: string[], hoy: string) => {
  const lista = correos.map((c) => c.toLowerCase()).filter(Boolean);
  if (!lista.length) return;
  const pases = await db`update metas_pases set comprador_id = ${usuarioId}
    where comprador_id is null and estado = 'aprobada' and lower(comprador_email) = any(${lista}) returning id, plan, regalo`;
  for (const p of pases) {
    if (p.regalo) continue;
    const actual = await paseReal(db, usuarioId, hoy);
    if (actual && PLANES[actual.plan].asientos >= PLANES[p.plan as ClavePlan].asientos) continue;
    const [{ n }] = await db`select count(*)::int as n from metas_miembros where pase_id = ${p.id}`;
    if (n) continue;
    await entrarAlPase(db, usuarioId, p.id, true);
  }
};

export type Fallo = "datos-invalidos" | "tope" | "no-existe" | "sin-plan" | "sin-cupo" | "codigo" | "ya-tienes";
export type Hecho = { ok: true; id?: string; primero?: boolean } | { ok: false; error: Fallo };
const mal = (error: Fallo): Hecho => ({ ok: false, error });
const bien = (extra: { id?: string; primero?: boolean } = {}): Hecho => ({ ok: true, ...extra });

export const crearItem = async (db: Db, usuarioId: string, item: unknown, hoy: string): Promise<Hecho> => {
  const d = validarDatos(item);
  if (!d) return mal("datos-invalidos");
  const mias = (await db`select datos from metas_items where usuario_id = ${usuarioId}`).filter((m) => !m.datos.borrador);
  const clase = tipoDe(d.tipo).clase;
  // Con plan no hay límite.
  if (!(await paseDe(db, usuarioId, hoy)) && mias.some((m) => tipoDe(m.datos.tipo).clase === clase)) return mal("sin-plan");
  const [f] = await db`insert into metas_items (usuario_id, datos) values (${usuarioId}, ${JSON.stringify(d)}::jsonb) returning id`;
  return bien({ id: f.id, primero: mias.length === 0 });
};

// Desde el 29 dic 2026 guardar es de pago (pedido por Pablo). Lo armado queda en la cuenta marcado como borrador, sin
// mostrarse, y pasa a ser suyo cuando la cuenta tiene plan, por pago, puntos o código. Así no depende del navegador.
/** Reemplaza lo que había sin pagar. Con una lista vacía solo lo quita. */
export const guardarBorradores = async (db: Db, usuarioId: string, items: unknown): Promise<Hecho> => {
  if (!Array.isArray(items)) return mal("datos-invalidos");
  const validos = items.slice(0, TOPE_BORRADORES).map(validarDatos).filter((d) => d !== null);
  if (items.length && !validos.length) return mal("datos-invalidos");
  await db`delete from metas_items where usuario_id = ${usuarioId} and datos ? 'borrador'`;
  for (const d of validos) await db`insert into metas_items (usuario_id, datos) values (${usuarioId}, ${JSON.stringify({ ...d, borrador: true })}::jsonb)`;
  return bien();
};

/** Con plan, lo armado deja de ser borrador. Devuelve lo que acaba de quedar guardado. */
export const activarBorradores = async (db: Db, usuarioId: string, hoy: string) => {
  if (!(await paseDe(db, usuarioId, hoy))) return [];
  const filas = await db`update metas_items set datos = datos - 'borrador' where usuario_id = ${usuarioId} and datos ? 'borrador' returning id, datos`;
  return filas as { id: string; datos: any }[];
};

export const guardarIdeas = async (db: Db, usuarioId: string, id: string, ideas: string[]) => {
  if (!esId(id)) return;
  await db`update metas_items set datos = jsonb_set(datos, '{ideas}', ${JSON.stringify(ideas)}::jsonb) where id = ${id} and usuario_id = ${usuarioId}`;
};

export const itemPropio = async (db: Db, usuarioId: string, id: unknown) => {
  if (!esId(id)) return undefined;
  const [f] = await db`select id, datos from metas_items where id = ${id} and usuario_id = ${usuarioId}`;
  return f as { id: string; datos: any } | undefined;
};

/** Propio, o compartido por alguien del mismo pase. */
const itemVisible = async (db: Db, usuarioId: string, id: unknown, hoy: string) => {
  if (!esId(id)) return undefined;
  const grupo = compartenCon(await paseDe(db, usuarioId, hoy));
  const [f] = await db`select id, datos, compartida, usuario_id from metas_items where id = ${id}
    and (usuario_id = ${usuarioId} or (compartida and usuario_id in (select usuario_id from metas_miembros where pase_id = ${grupo})))`;
  return f as { id: string; datos: any; compartida: boolean; usuario_id: string } | undefined;
};

export const editarItem = async (db: Db, usuarioId: string, c: any): Promise<Hecho> => {
  const f = await itemPropio(db, usuarioId, c.id);
  if (!f) return mal("no-existe");
  const d = validarDatos({
    ...f.datos, meta: c.meta ?? f.datos.meta, porSemana: c.porSemana ?? f.datos.porSemana, dias: c.dias ?? f.datos.dias, hora: c.hora ?? f.datos.hora,
  });
  if (!d) return mal("datos-invalidos");
  await db`update metas_items set datos = datos || ${JSON.stringify(d)}::jsonb where id = ${f.id}`;
  return bien();
};

export const borrarItem = async (db: Db, usuarioId: string, id: unknown): Promise<Hecho> => {
  if (!esId(id)) return mal("no-existe");
  const [f] = await db`delete from metas_items where id = ${id} and usuario_id = ${usuarioId} returning id`;
  return f ? bien() : mal("no-existe");
};

export const compartirItem = async (db: Db, usuarioId: string, id: unknown, compartida: boolean, hoy: string): Promise<Hecho> => {
  const pase = await paseDe(db, usuarioId, hoy);
  if (compartida && !(pase && PLANES[pase.plan].asientos > 1)) return mal("sin-plan");
  if (!esId(id)) return mal("no-existe");
  const [f] = await db`update metas_items set compartida = ${compartida} where id = ${id} and usuario_id = ${usuarioId} returning id`;
  return f ? bien() : mal("no-existe");
};

/** El día que manda el navegador, si está a un día o menos del de Colombia. */
export const diaValido = (dia: unknown, hoy: string) => (esDia(dia) && Math.abs(diasEntre(hoy, dia)) <= 1 ? dia : hoy);

export const anotarAvance = async (db: Db, usuarioId: string, c: any, hoy: string): Promise<Hecho> => {
  const f = await itemVisible(db, usuarioId, c.id, hoy);
  if (!f) return mal("no-existe");
  const proposito = tipoDe(f.datos.tipo).clase === "proposito";
  const n = proposito ? 1 : validarCantidad(c.cantidad);
  if (!n) return mal("datos-invalidos");
  const dia = diaValido(c.dia, hoy);
  const [{ total, delDia }] = await db`select count(*)::int as total, count(*) filter (where dia = ${dia}::date)::int as "delDia"
    from metas_avances where item_id = ${f.id}`;
  // Un propósito cuenta una vez por día.
  if (proposito && delDia) return bien();
  if (total >= TOPE_AVANCES) return mal("tope");
  const [{ previos }] = await db`select count(*)::int as previos from metas_avances where usuario_id = ${usuarioId}`;
  // Quién avanzó solo se guarda en lo compartido, y solo con nombres del mismo pase.
  let quien = "";
  if (f.compartida) {
    const estado = await leerEstado(db, usuarioId, hoy);
    const validos = [...(estado.plan?.miembros.map((m) => m.nombre) ?? []), ...(estado.plan?.nombres ?? [])];
    const pedido = limpiar(c.quien, 30);
    quien = validos.includes(pedido) ? pedido : estado.nombre;
  }
  await db`insert into metas_avances (item_id, usuario_id, cantidad, quien, dia) values (${f.id}, ${usuarioId}, ${n}, ${quien}, ${dia}::date)`;
  return bien({ primero: previos === 0 });
};

export const desmarcar = async (db: Db, usuarioId: string, c: any, hoy: string): Promise<Hecho> => {
  const f = await itemVisible(db, usuarioId, c.id, hoy);
  if (!f) return mal("no-existe");
  await db`delete from metas_avances where item_id = ${f.id} and dia = ${diaValido(c.dia, hoy)}::date`;
  return bien();
};

export const quitarAvance = async (db: Db, usuarioId: string, c: any, hoy: string): Promise<Hecho> => {
  const f = await itemVisible(db, usuarioId, c.id, hoy);
  if (!f || !esId(c.avanceId)) return mal("no-existe");
  await db`delete from metas_avances where id = ${c.avanceId} and item_id = ${f.id}`;
  return bien();
};

/** Lo que se creó sin cuenta pasa a la cuenta, una sola vez y dentro de lo que permite el plan. */
export const importar = async (db: Db, usuarioId: string, c: any, hoy: string): Promise<Hecho> => {
  // Lo armado sin pagar no cuenta, para no perder lo que ya estaba guardado en el navegador.
  const [{ n }] = await db`select count(*)::int as n from metas_items where usuario_id = ${usuarioId} and not (datos ? 'borrador')`;
  if (n) return bien();
  if (c.nombre && !(await nombreDe(db, usuarioId))) await guardarNombre(db, usuarioId, c.nombre);
  let avances = 0;
  for (const item of Array.isArray(c.items) ? c.items : []) {
    const r = await crearItem(db, usuarioId, item, hoy);
    if (!r.ok || !r.id) continue;
    for (const a of Array.isArray(item.avances) ? item.avances : []) {
      const v = validarCantidad(a?.cantidad);
      if (!v || !esDia(a.dia) || diasEntre(a.dia, hoy) < -1 || diasEntre(a.dia, hoy) > 800 || avances >= TOPE_IMPORTADOS) continue;
      avances++;
      await db`insert into metas_avances (item_id, usuario_id, cantidad, dia) values (${r.id}, ${usuarioId}, ${v}, ${a.dia}::date)`;
    }
  }
  return bien();
};

/** Personas sin cuenta del plan Familia. Cada nombre ocupa un cupo. */
export const cambiarNombres = async (db: Db, usuarioId: string, c: any, hoy: string): Promise<Hecho> => {
  const pase = await paseDe(db, usuarioId, hoy);
  if (!pase || !pase.titular || PLANES[pase.plan].asientos < 2) return mal("sin-plan");
  const nombre = limpiar(c.nombre, 20);
  if (!nombre) return mal("datos-invalidos");
  const nombres: string[] = Array.isArray(pase.nombres) ? pase.nombres : [];
  if (c.quitar) {
    await db`update metas_pases set nombres = ${JSON.stringify(nombres.filter((x) => x !== nombre))}::jsonb where id = ${pase.id}`;
    return bien();
  }
  const [{ n }] = await db`select count(*)::int as n from metas_miembros where pase_id = ${pase.id}`;
  if (nombres.includes(nombre)) return bien();
  if (n + nombres.length >= PLANES[pase.plan].asientos) return mal("sin-cupo");
  await db`update metas_pases set nombres = ${JSON.stringify([...nombres, nombre])}::jsonb where id = ${pase.id}`;
  return bien();
};

// Los códigos que salen al compartir quedan como pases sin cobro, numerados. El número es único, así que nunca salen
// más que los cupos aunque lleguen dos a la vez.
export const quedanRegalos = async (db: Db, cupos: number) => {
  const [{ n }] = await db`select count(*)::int as n from metas_pases where transaccion like 'compartir-%'`;
  return Math.max(0, cupos - n);
};

/** Un código nuevo del plan Personal. null si ya se acabaron los cupos. */
export const entregarRegalo = async (db: Db, cupos: number, nuevoCodigo: () => string): Promise<string | null> => {
  for (let intento = 0; intento < 8; intento++) {
    const codigo = nuevoCodigo();
    const [f] = await db`insert into metas_pases (transaccion, plan, centavos, codigo, regalo)
      select 'compartir-' || x.n, 'personal', 0, ${codigo}::text, true
      from (select count(*)::int + 1 as n from metas_pases where transaccion like 'compartir-%') x
      where x.n <= ${cupos}::int
      on conflict do nothing returning codigo`;
    if (f) return f.codigo as string;
    // Un pedido repetido ya tiene su código.
    if (await esCodigoCompartido(db, codigo)) return codigo;
    if (!(await quedanRegalos(db, cupos))) return null;
  }
  throw new Error("No se pudo apartar el código");
};

/** Si es un código que salió al compartir. */
export const esCodigoCompartido = async (db: Db, codigo: unknown) => {
  const limpio = normalizarCodigo(codigo);
  return Boolean(limpio) && (await db`select 1 from metas_pases where codigo = ${limpio} and transaccion like 'compartir-%'`).length > 0;
};

export const esPaseCompartido = async (db: Db, paseId: string) =>
  (await db`select 1 from metas_pases where id = ${paseId} and transaccion like 'compartir-%'`).length > 0;

export const normalizarCodigo = (x: unknown) => {
  const t = String(x ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return /^M27[A-Z0-9]{8}$/.test(t) ? `M27 ${t.slice(3, 7)} ${t.slice(7)}` : "";
};

/** Entra al pase de un código, como regalo o como cupo de pareja o familia. */
export const canjear = async (db: Db, usuarioId: string, codigo: unknown, hoy: string): Promise<Hecho> => {
  const limpio = normalizarCodigo(codigo);
  if (!limpio || !planVigente(hoy)) return mal("codigo");
  const [pase] = await db`select id, plan, nombres from metas_pases where codigo = ${limpio} and estado = 'aprobada'`;
  if (!pase) return mal("codigo");
  const actual = await paseReal(db, usuarioId, hoy);
  if (actual?.id === pase.id) return bien();
  const cupos = PLANES[pase.plan as ClavePlan].asientos;
  if (actual && PLANES[actual.plan].asientos >= cupos) return mal("ya-tienes");
  const [{ n, titular }] = await db`select count(*)::int as n, count(*) filter (where titular)::int as titular from metas_miembros where pase_id = ${pase.id}`;
  if (n + (pase.nombres?.length ?? 0) >= cupos) return mal("sin-cupo");
  await entrarAlPase(db, usuarioId, pase.id, titular === 0);
  return bien();
};
