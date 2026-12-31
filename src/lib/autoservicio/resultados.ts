// Lo que genera cada persona en un servicio que funciona solo, qué está abierto y con qué puede abrirlo.
// Recibe la conexión como parámetro para poder probarse con una base local.
import type { Db } from "../cuenta-datos.ts";

/** Generaciones por persona y día, para cuidar el costo de la IA. Con plan son más. */
export const BORRADORES_POR_DIA = 5;
export const BORRADORES_POR_DIA_PLAN = 20;
/** Resultados que abre un mes de plan. */
export const POR_MES_PLAN = 30;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const hayAutoservicio = async (db: Db) => (await db`select to_regclass('servicio_resultados') is not null as hay`)[0]?.hay === true;

export const guardarResultado = async (db: Db, usuarioId: string, servicio: string, titulo: string, resultado: unknown): Promise<string> =>
  (await db`insert into servicio_resultados (usuario_id, servicio, titulo, resultado)
    values (${usuarioId}, ${servicio}, ${titulo.slice(0, 200)}, ${JSON.stringify(resultado)}::jsonb) returning id`)[0].id as string;

export const leerResultado = async (db: Db, usuarioId: string, servicio: string, id: string) => {
  if (!UUID.test(id)) return undefined;
  const [f] = await db`select id, titulo, resultado, desbloqueado_por from servicio_resultados
    where id = ${id} and usuario_id = ${usuarioId} and servicio = ${servicio}`;
  return f as { id: string; titulo: string; resultado: any; desbloqueado_por: string | null } | undefined;
};

export const listarResultados = async (db: Db, usuarioId: string, servicio: string) =>
  db`select id, titulo, desbloqueado_por, creado_at from servicio_resultados
    where usuario_id = ${usuarioId} and servicio = ${servicio} order by creado_at desc limit 30`;

/** Guarda lo editado. Solo lo que ya está abierto se puede editar. */
export const actualizarResultado = async (db: Db, usuarioId: string, servicio: string, id: string, titulo: string, resultado: unknown) =>
  UUID.test(id) && (await db`update servicio_resultados set resultado = ${JSON.stringify(resultado)}::jsonb, titulo = ${titulo.slice(0, 200)}, actualizado_at = now()
    where id = ${id} and usuario_id = ${usuarioId} and servicio = ${servicio} and desbloqueado_por is not null returning id`).length > 0;

export const generadosHoy = async (db: Db, usuarioId: string, servicio: string): Promise<number> =>
  (await db`select count(*)::int as n from servicio_resultados where usuario_id = ${usuarioId} and servicio = ${servicio}
    and (creado_at at time zone 'America/Bogota')::date = (now() at time zone 'America/Bogota')::date`)[0].n as number;

/** Pagos sueltos sin usar y plan vigente. */
export const estadoCuenta = async (db: Db, usuarioId: string, servicio: string) => {
  const [{ n }] = await db`select count(*)::int as n from servicio_pagos
    where usuario_id = ${usuarioId} and servicio = ${servicio} and tipo = 'uno' and estado = 'aprobada' and usado_en is null`;
  // El plan vigente puede venir de varios meses seguidos: se toma el último vencimiento y el mes en curso.
  const [plan] = await db`select max(hasta) as hasta, max(hasta) - interval '1 month' as desde from servicio_pagos
    where usuario_id = ${usuarioId} and servicio = ${servicio} and tipo = 'mes' and estado = 'aprobada' and hasta > now()`;
  let usadosPlan = 0;
  if (plan?.hasta) {
    usadosPlan = (await db`select count(*)::int as n from servicio_resultados where usuario_id = ${usuarioId} and servicio = ${servicio}
      and desbloqueado_por = 'plan' and desbloqueado_at > now() - interval '1 month'`)[0].n as number;
  }
  return { creditos: n as number, planHasta: plan?.hasta ? new Date(plan.hasta) : null, quedanPlan: plan?.hasta ? Math.max(0, POR_MES_PLAN - usadosPlan) : 0 };
};

const abrir = async (db: Db, usuarioId: string, servicio: string, id: string, medio: "pago" | "puntos" | "plan") =>
  (await db`update servicio_resultados set desbloqueado_por = ${medio}, desbloqueado_at = now()
    where id = ${id} and usuario_id = ${usuarioId} and servicio = ${servicio} and desbloqueado_por is null returning id`).length > 0;

export type ResultadoApertura = "abierto" | "ya-abierto" | "no-existe" | "sin-saldo";

/** Abre con un pago suelto sin usar o con el plan del mes. */
export const abrirConSaldo = async (db: Db, usuarioId: string, servicio: string, id: string): Promise<ResultadoApertura> => {
  const f = await leerResultado(db, usuarioId, servicio, id);
  if (!f) return "no-existe";
  if (f.desbloqueado_por) return "ya-abierto";
  const cuenta = await estadoCuenta(db, usuarioId, servicio);
  if (cuenta.planHasta && cuenta.quedanPlan > 0) return (await abrir(db, usuarioId, servicio, id, "plan")) ? "abierto" : "ya-abierto";
  const [pago] = await db`update servicio_pagos set usado_en = ${id}
    where transaccion = (select transaccion from servicio_pagos where usuario_id = ${usuarioId} and servicio = ${servicio}
      and tipo = 'uno' and estado = 'aprobada' and usado_en is null order by creado_at limit 1)
    and usado_en is null returning transaccion`;
  if (!pago) return "sin-saldo";
  if (await abrir(db, usuarioId, servicio, id, "pago")) return "abierto";
  await db`update servicio_pagos set usado_en = null where transaccion = ${pago.transaccion}`;
  return "ya-abierto";
};

/** Abre porque la herramienta viene en el plan de la persona (Premium Plus). No gasta pagos, gratis ni puntos. */
export const abrirConPlan = async (db: Db, usuarioId: string, servicio: string, id: string): Promise<ResultadoApertura> => {
  const f = await leerResultado(db, usuarioId, servicio, id);
  if (!f) return "no-existe";
  if (f.desbloqueado_por) return "ya-abierto";
  return (await abrir(db, usuarioId, servicio, id, "plan")) ? "abierto" : "ya-abierto";
};

/** Cuántos resultados gratis ya usó la persona en un servicio. Queda contado aunque borre el resultado. */
export const gratisUsados = async (db: Db, usuarioId: string, servicio: string): Promise<number> =>
  (await db`select count(*)::int as n from servicio_pagos where usuario_id = ${usuarioId} and servicio = ${servicio}
    and transaccion like 'gratis-%'`)[0].n as number;

/**
 * Abre uno de los `total` resultados gratis de la cuenta. Cada gratis usado queda como un pago de 0 pesos con una
 * transacción numerada del 1 al total, así dos solicitudes a la vez no pueden pasarse del cupo.
 */
export const abrirGratis = async (db: Db, usuarioId: string, servicio: string, id: string, total: number): Promise<ResultadoApertura> => {
  const f = await leerResultado(db, usuarioId, servicio, id);
  if (!f) return "no-existe";
  if (f.desbloqueado_por) return "ya-abierto";
  for (let n = 1; n <= total; n++) {
    const transaccion = `gratis-${servicio}-${usuarioId}-${n}`;
    const [puesto] = await db`insert into servicio_pagos (transaccion, usuario_id, servicio, tipo, centavos, usado_en)
      values (${transaccion}, ${usuarioId}, ${servicio}, 'uno', 0, ${id}) on conflict (transaccion) do nothing returning transaccion`;
    if (!puesto) continue;
    if (await abrir(db, usuarioId, servicio, id, "pago")) return "abierto";
    await db`delete from servicio_pagos where transaccion = ${transaccion}`;
    return "ya-abierto";
  }
  return "sin-saldo";
};

/** Abre con puntos. Si ya estaba abierto no gasta, y si no se pudo abrir devuelve los puntos. */
export const abrirConPuntos = async (
  db: Db,
  usuario: { id: string; clerkUserId: string },
  servicio: string,
  id: string,
  canje: {
    leer: (db: Db, u: { id: string; clerkUserId: string }) => Promise<{ vistos: number } | undefined>;
    canjear: (db: Db, u: { id: string; clerkUserId: string }, vistos: number) => Promise<{ resultado: string; numero?: number }>;
    devolver: (db: Db, usuarioId: string, numero: number) => Promise<void>;
  },
): Promise<ResultadoApertura | "reintentar"> => {
  const f = await leerResultado(db, usuario.id, servicio, id);
  if (!f) return "no-existe";
  if (f.desbloqueado_por) return "ya-abierto";
  const antes = await canje.leer(db, usuario);
  if (!antes) return "sin-saldo";
  const c = await canje.canjear(db, usuario, antes.vistos);
  if (c.resultado === "puntos-insuficientes" || c.resultado === "no-disponible") return "sin-saldo";
  if (c.resultado !== "canjeado" || c.numero === undefined) return "reintentar";
  if (await abrir(db, usuario.id, servicio, id, "puntos")) return "abierto";
  await canje.devolver(db, usuario.id, c.numero);
  return "ya-abierto";
};
