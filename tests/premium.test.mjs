// Pruebas de Premium para personas (corte B): precios, referencia de Wompi, aplicar pagos y renovar, gracia,
// avisos de Polar, cancelar y el estado de Mi suscripción, contra PGlite. No llama a Wompi ni a Polar.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import * as P from "../src/lib/premium.ts";

const ID = "6f1b6a52-0c1e-4a8e-9d57-2f6a1b9c0d11";

const preparar = async () => {
  const pg = new PGlite();
  // db/001 pide pgcrypto, que PGlite no trae; gen_random_uuid ya viene en Postgres.
  await pg.exec(readFileSync(new URL("../db/001_cuentas.sql", import.meta.url), "utf8").replace(/create extension[^;]*;/gi, ""));
  const m = readFileSync(new URL("../db/023_premium_personas.sql", import.meta.url), "utf8");
  await pg.exec(m);
  await pg.exec(m); // se puede correr dos veces
  const db = async (partes, ...valores) => (await pg.query(partes.reduce((s, x, i) => s + "$" + i + x), valores)).rows;
  await db`insert into usuarios (id, clerk_user_id, email) values (${ID}, 'user_1', 'ana@correo.co')`;
  return db;
};
const abiertos = async (db, dia) => (await db`
  select count(*)::int as n from derechos where usuario_id = ${ID} and origen = 'suscripcion' and (hasta is null or hasta > ${dia}::timestamptz)`)[0].n;

test("precios de Premium: 8 USD o 26.000 COP al mes, 12 meses al precio de 10", () => {
  assert.equal(P.valorPremium(1, "COP"), 26000);
  assert.equal(P.valorPremium(3, "COP"), 78000);
  assert.equal(P.valorPremium(12, "COP"), 260000);
  assert.equal(P.valorPremium(1, "USD"), 8);
  assert.equal(P.textoPremium("COP"), "26.000 COP al mes");
  assert.equal(P.textoPremium("USD"), "8 USD al mes");
  assert.equal(P.monedaDe("CO"), "COP");
  assert.equal(P.monedaDe("US"), "USD");
  assert.equal(P.monedaDe(null), "COP");
  assert.equal(P.monedaDe("US", "COP"), "COP");
});

test("la referencia de Wompi lleva la cuenta y los meses, y no acepta otros meses", () => {
  const r = P.referenciaPremium(ID, 3);
  assert.ok(P.esReferenciaPremium(r));
  assert.deepEqual(P.leerReferenciaPremium(r), { usuarioId: ID, meses: 3 });
  assert.equal(P.leerReferenciaPremium(r.replace("_m3_", "_m2_")), null);
  assert.equal(P.leerReferenciaPremium(`lt_${ID}_a1p1_abcdef`), null);
});

test("un pago en pesos abre el contenido de pago hasta lo pagado más 7 días y se aplica una sola vez", async () => {
  const db = await preparar();
  const tx = (id, meses, extra = {}) => ({ id, reference: P.referenciaPremium(ID, meses), status: "APPROVED", currency: "COP", amount_in_cents: P.valorPremium(meses) * 100, ...extra });
  assert.equal((await P.aplicarWompiPremium(db, tx("tx-0001", 1, { amount_in_cents: 100 }), "2027-01-10")).estado, "monto-distinto");
  assert.equal((await P.aplicarWompiPremium(db, tx("tx-0001", 1, { status: "DECLINED" }), "2027-01-10")).estado, "sin-aprobar");
  assert.equal((await P.aplicarWompiPremium(db, tx("tx-0001", 1), "2027-01-10")).estado, "activado");
  assert.equal((await P.aplicarWompiPremium(db, tx("tx-0001", 1), "2027-01-10")).estado, "repetido");
  let mio = await P.leerPremium(db, ID, "2027-01-10");
  assert.equal(mio.pagadoHasta, "2027-02-09");
  assert.equal(mio.accesoHasta, "2027-02-16");
  assert.equal(mio.estado, "activa");
  assert.ok((await abiertos(db, "2027-02-16T12:00:00Z")) > 0);
  assert.equal(await abiertos(db, "2027-02-18T12:00:00Z"), 0);
  // Renovar antes del final suma los meses al final de lo pagado.
  assert.equal((await P.aplicarWompiPremium(db, tx("tx-0002", 3), "2027-02-05")).estado, "renovado");
  mio = await P.leerPremium(db, ID, "2027-02-05");
  assert.equal(mio.pagadoHasta, "2027-05-09");
  assert.equal(mio.pagos.length, 2);
  assert.ok((await abiertos(db, "2027-05-15T12:00:00Z")) > 0);
  assert.ok(await P.pagoPremiumConfirmado(db, ID, "tx-0002"));
  assert.ok(!(await P.pagoPremiumConfirmado(db, ID, "tx-0009")));
});

test("estado de Mi suscripción: por renovar, gracia, vencida y cancelada", () => {
  assert.equal(P.estadoPremium("wompi", "2027-02-09", false, "2027-01-20"), "activa");
  assert.equal(P.estadoPremium("wompi", "2027-02-09", false, "2027-02-03"), "por-renovar");
  assert.equal(P.estadoPremium("wompi", "2027-02-09", false, "2027-02-12"), "gracia");
  assert.equal(P.estadoPremium("wompi", "2027-02-09", false, "2027-02-20"), "vencida");
  assert.equal(P.estadoPremium("wompi", "2027-02-09", true, "2027-02-01"), "cancelada");
  assert.equal(P.estadoPremium("wompi", "2027-02-09", true, "2027-02-20"), "terminada");
  assert.equal(P.estadoPremium("polar", "2027-02-09", false, "2027-02-12"), "activa");
  assert.ok(P.tienePremium("gracia"));
  assert.ok(!P.tienePremium("vencida"));
});

test("cancelar en pesos pide el motivo y deja el acceso hasta el final", async () => {
  const db = await preparar();
  await P.aplicarPagoPremium(db, { id: "wompi:t1", usuarioId: ID, meses: 1, monto: 26000, referencia: "r" }, "2027-01-10");
  assert.deepEqual(await P.cancelarPremium(db, ID, "  "), { ok: false, error: "motivo" });
  assert.deepEqual(await P.cancelarPremium(db, ID, "Ya no tengo tiempo"), { ok: true, proveedor: "wompi" });
  const mio = await P.leerPremium(db, ID, "2027-01-20");
  assert.equal(mio.estado, "cancelada");
  assert.ok((await abiertos(db, "2027-02-09T12:00:00Z")) > 0);
  // Volver a pagar quita la cancelación.
  await P.aplicarPagoPremium(db, { id: "wompi:t2", usuarioId: ID, meses: 1, monto: 26000, referencia: "r" }, "2027-01-20");
  assert.equal((await P.leerPremium(db, ID, "2027-01-20")).cancelada, false);
});

test("los avisos de Polar se anotan para Mi suscripción y no tocan los accesos", async () => {
  const db = await preparar();
  const producto = P.PRODUCTO_POLAR_PREMIUM;
  assert.ok(producto);
  const pagado = { type: "order.paid", data: { id: "o1", product_id: producto, subscription_id: "s1", total_amount: 800, customer: { email: "Ana@Correo.co" } } };
  assert.ok(P.esAvisoPolarPremium(pagado));
  assert.ok(!P.esAvisoPolarPremium({ data: { product_id: "otro" } }));
  assert.equal(await P.anotarPolarPremium(db, pagado, "2027-01-10"), "pago-anotado");
  assert.equal(await P.anotarPolarPremium(db, pagado, "2027-01-10"), "repetido");
  let mio = await P.leerPremium(db, ID, "2027-01-10");
  assert.equal(mio.proveedor, "polar");
  assert.equal(mio.estado, "activa");
  assert.equal(mio.pagos[0].monto, 8);
  const cancela = { type: "subscription.updated", data: { id: "s1", product_id: producto, current_period_end: "2027-02-10T00:00:00Z", cancel_at_period_end: true, customer: { email: "ana@correo.co" } } };
  assert.equal(await P.anotarPolarPremium(db, cancela, "2027-01-15"), "cancelada");
  mio = await P.leerPremium(db, ID, "2027-01-15");
  assert.equal(mio.estado, "cancelada");
  assert.equal(mio.pagadoHasta, "2027-02-10");
  assert.equal(await abiertos(db, "2027-01-15T12:00:00Z"), 0);
  assert.equal(await P.anotarPolarPremium(db, { ...pagado, data: { ...pagado.data, customer: { email: "otra@correo.co" } } }), "sin-cuenta");
});
