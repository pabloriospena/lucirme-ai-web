// Premium Plus, el segundo plan para personas (Pablo, 31 dic 2026; Reglas sección 3). Todo lo de Premium más Al Peso,
// Arriendo al Día, el plan Personal de Metas mientras esté activo y las herramientas que se publiquen después.
// Sin tablas nuevas: el pago queda en premium_pagos, alarga Premium como siempre y las herramientas quedan en una
// fila de derechos (plus-acceso.ts). Así quien ya pagó Premium no pierde días.
// En pesos con Wompi: 1 mes o 12 meses al precio de 10. En dólares falta crear el producto en Polar.
// Un mes también se canjea con 1.875 puntos (premium-puntos.ts). No hay pago de 3 meses porque no se ha definido.
import { randomBytes } from "node:crypto";
import { aplicarPagoPremium, GRACIA_PREMIUM, urlWompi, wompiPremiumListo } from "./premium.ts";
import { SLUG_PLUS } from "./plus-acceso.ts";
import { hoyBogota, mesesCobrados, sumarDias, sumarMeses, type Moneda } from "./pagos-teams.ts";

export { SLUG_PLUS, tienePlus } from "./plus-acceso.ts";

type Db = (partes: TemplateStringsArray, ...valores: unknown[]) => Promise<any[]>;

export const PRECIO_PLUS = { USD: 12.5, COP: 35000 } as const;
export const MESES_PLUS = [1, 12] as const;
export type MesesPlus = (typeof MESES_PLUS)[number];

export const valorPlus = (meses: number) => PRECIO_PLUS.COP * mesesCobrados(meses);
/** 35.000 COP o 12,5 USD, con coma decimal como en el resto del texto en español. */
export const precioPlus = (valor: number, moneda: Moneda = "COP") => `${new Intl.NumberFormat("es-CO").format(valor)} ${moneda}`;
export const textoPlus = (moneda: Moneda) => `${precioPlus(PRECIO_PLUS[moneda], moneda)} al mes`;

/** Lo que suma Plus sobre Premium. */
export const INCLUYE_PLUS = [
  "Todo lo de Premium.",
  "Al Peso con las alertas de tu banco.",
  "Tus contratos en Arriendo al Día.",
  "El plan Personal de Metas y propósitos.",
  "Las herramientas nuevas que publiquemos.",
  "Puedes recomendar qué herramienta hacer.",
];

// Referencia de Wompi: lpp_<cuenta>_m<meses>_<azar>. El monto se recalcula desde aquí al recibir el aviso.
export const referenciaPlus = (usuarioId: string, meses: MesesPlus) => `lpp_${usuarioId}_m${meses}_${randomBytes(6).toString("hex")}`;
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const REFERENCIA = new RegExp(`^lpp_(${UUID})_m(\\d{1,2})_[0-9a-f]{6,32}$`, "i");
export const leerReferenciaPlus = (r: string) => {
  const m = REFERENCIA.exec(r);
  if (!m) return null;
  const meses = Number(m[2]);
  return MESES_PLUS.includes(meses as MesesPlus) ? { usuarioId: m[1].toLowerCase(), meses: meses as MesesPlus } : null;
};
export const esReferenciaPlus = (r: string) => r.startsWith("lpp_");

export const urlWompiPlus = (referencia: string, email: string, volver: string): string | null => {
  const x = leerReferenciaPlus(referencia);
  return x && wompiPremiumListo() ? urlWompi(referencia, valorPlus(x.meses), email, volver) : null;
};

/** Último día pagado y último día con acceso (con la gracia). Sin Plus vigente no devuelve nada. */
export const leerPlus = async (db: Db, usuarioId: string, hoy = hoyBogota()) => {
  const [f] = await db`
    select to_char((hasta at time zone 'America/Bogota')::date - 1, 'YYYY-MM-DD') as ultimo
    from derechos where usuario_id = ${usuarioId} and contenido_slug = ${SLUG_PLUS} and origen = 'suscripcion'`;
  const ultimo = f?.ultimo as string | undefined;
  if (!ultimo || ultimo < hoy) return undefined;
  return { pagadoHasta: sumarDias(ultimo, -GRACIA_PREMIUM), accesoHasta: ultimo };
};

export const aplicarPagoPlus = async (
  db: Db, d: { id: string; usuarioId: string; meses: MesesPlus; monto: number; referencia: string }, hoy = hoyBogota(),
): Promise<string> => {
  const [u] = await db`select id from usuarios where id = ${d.usuarioId}`;
  if (!u) return "sin-cuenta";
  // Las herramientas van primero y marcadas con el pago: si algo falla después, repetir el aviso no suma meses dos veces.
  const marca = `plus:${d.id}`;
  const [pagado] = await db`select 1 from premium_pagos where id = ${d.id}`;
  const [puesto] = await db`select 1 from derechos where usuario_id = ${d.usuarioId} and contenido_slug = ${SLUG_PLUS} and referencia_externa = ${marca}`;
  if (!pagado && !puesto) {
    const actual = await leerPlus(db, d.usuarioId, hoy);
    const desde = actual && actual.pagadoHasta >= hoy ? sumarDias(actual.pagadoHasta, 1) : hoy;
    const hasta = sumarDias(sumarDias(sumarMeses(desde, d.meses), -1), GRACIA_PREMIUM);
    await db`insert into contenidos (slug, tipo) values (${SLUG_PLUS}, 'herramienta') on conflict (slug) do nothing`;
    await db`
      insert into derechos (usuario_id, contenido_slug, origen, referencia_externa, hasta)
      values (${d.usuarioId}, ${SLUG_PLUS}, 'suscripcion', ${marca}, (${hasta}::date + 1)::timestamp at time zone 'America/Bogota')
      on conflict (usuario_id, contenido_slug, origen) do update set
        hasta = greatest(derechos.hasta, excluded.hasta), referencia_externa = excluded.referencia_externa`;
  }
  return aplicarPagoPremium(db, d, hoy);
};

/** Aviso de Wompi ya autenticado, con referencia lpp_. Recalcula el monto: si no coincide, no aplica nada. */
export const aplicarWompiPlus = async (db: Db, t: any, hoy = hoyBogota()) => {
  const ref = String(t?.reference ?? "");
  const x = leerReferenciaPlus(ref);
  if (!x) return { estado: "referencia-ajena" };
  if (t?.status !== "APPROVED") return { estado: "sin-aprobar" };
  const monto = valorPlus(x.meses);
  if (t?.currency !== "COP" || Number(t?.amount_in_cents) !== monto * 100) return { estado: "monto-distinto" };
  const estado = await aplicarPagoPlus(db, { id: `wompi:${String(t.id)}`, usuarioId: x.usuarioId, meses: x.meses, monto, referencia: ref }, hoy);
  return { estado, usuarioId: x.usuarioId, meses: x.meses };
};
