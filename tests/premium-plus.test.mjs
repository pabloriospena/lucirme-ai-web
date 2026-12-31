// Premium Plus: precios, referencia, monto, acceso a las herramientas y cómo convive con Premium, contra PGlite.
// No llama a Wompi.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import * as P from "../src/lib/premium.ts";
import * as X from "../src/lib/premium-plus.ts";
import { paseDe, paseReal } from "../src/lib/metas/datos.ts";

const ID = "6f1b6a52-0c1e-4a8e-9d57-2f6a1b9c0d11";
const sqlDe = (n) => readFileSync(new URL(`../db/${n}`, import.meta.url), "utf8").replace(/create extension[^;]*;/gi, "");

const preparar = async () => {
  const pg = new PGlite();
  for (const n of ["001_cuentas.sql", "023_premium_personas.sql", "043_metas.sql"]) await pg.exec(sqlDe(n));
  const db = async (partes, ...valores) => (await pg.query(partes.reduce((s, x, i) => s + "$" + i + x), valores)).rows;
  await db`insert into usuarios (id, clerk_user_id, email) values (${ID}, 'user_1', 'ana@correo.co')`;
  return db;
};
const tx = (id, ref, monto, extra = {}) => ({ id, reference: ref, status: "APPROVED", currency: "COP", amount_in_cents: monto * 100, ...extra });
const plus = (id, meses, extra) => tx(id, X.referenciaPlus(ID, meses), X.valorPlus(meses), extra);

test("precios de Premium Plus: 35.000 COP o 12,5 USD al mes, 12 meses a 350.000, sin 3 meses", () => {
  assert.equal(X.valorPlus(1), 35000);
  assert.equal(X.valorPlus(12), 350000);
  assert.equal(X.textoPlus("COP"), "35.000 COP al mes");
  assert.equal(X.textoPlus("USD"), "12,5 USD al mes");
  assert.deepEqual([...X.MESES_PLUS], [1, 12]);
  assert.equal(P.valorPremium(1, "COP"), 26000);
});

test("la referencia de Plus no se confunde con la de Premium", () => {
  const r = X.referenciaPlus(ID, 12);
  assert.ok(X.esReferenciaPlus(r));
  assert.ok(!P.esReferenciaPremium(r));
  assert.equal(P.leerReferenciaPremium(r), null);
  assert.deepEqual(X.leerReferenciaPlus(r), { usuarioId: ID, meses: 12 });
  assert.equal(X.leerReferenciaPlus(r.replace("_m12_", "_m3_")), null);
});

test("pagar Plus abre Premium y las herramientas, una sola vez, y el monto de Premium no alcanza", async () => {
  const db = await preparar();
  assert.equal(await X.tienePlus(db, ID), false);
  assert.equal((await X.aplicarWompiPlus(db, plus("t-1", 1, { amount_in_cents: 2600000 }), "2027-01-10")).estado, "monto-distinto");
  assert.equal((await X.aplicarWompiPlus(db, plus("t-1", 1, { status: "DECLINED" }), "2027-01-10")).estado, "sin-aprobar");
  const pago = plus("t-1", 1);
  assert.equal((await X.aplicarWompiPlus(db, pago, "2027-01-10")).estado, "activado");
  assert.equal((await X.aplicarWompiPlus(db, pago, "2027-01-10")).estado, "repetido");
  assert.equal((await X.leerPlus(db, ID, "2027-01-10")).pagadoHasta, "2027-02-09");
  assert.equal((await P.leerPremium(db, ID, "2027-01-10")).pagadoHasta, "2027-02-09");
  assert.equal(await X.leerPlus(db, ID, "2027-02-17"), undefined);
  // Renovar suma al final y repetir el aviso viejo no suma de nuevo.
  assert.equal((await X.aplicarWompiPlus(db, plus("t-2", 1), "2027-02-01")).estado, "renovado");
  assert.equal((await X.aplicarWompiPlus(db, pago, "2027-02-01")).estado, "repetido");
  assert.equal((await X.leerPlus(db, ID, "2027-02-01")).pagadoHasta, "2027-03-09");
});

test("quien ya tenía Premium no pierde días: las herramientas empiezan hoy y Premium se suma al final", async () => {
  const db = await preparar();
  await P.aplicarWompiPremium(db, tx("p-1", P.referenciaPremium(ID, 12), P.valorPremium(12)), "2027-01-10");
  await X.aplicarWompiPlus(db, plus("t-1", 1), "2027-03-01");
  assert.equal((await X.leerPlus(db, ID, "2027-03-01")).pagadoHasta, "2027-03-31");
  assert.equal((await P.leerPremium(db, ID, "2027-03-01")).pagadoHasta, "2028-02-09");
});

test("Plus da el plan Personal de Metas sin crear un pase, y deja de darlo cuando termina", async () => {
  const db = await preparar();
  assert.equal(await paseDe(db, ID, "2027-01-10"), undefined);
  await X.aplicarWompiPlus(db, plus("t-1", 12), "2027-01-10");
  assert.equal((await paseDe(db, ID, "2027-01-10")).plan, "personal");
  assert.equal(await paseReal(db, ID, "2027-01-10"), undefined);
  await db`update derechos set hasta = now() - interval '1 day' where usuario_id = ${ID}`;
  assert.equal(await paseDe(db, ID, "2027-01-10"), undefined);
});
