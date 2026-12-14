import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { aplicarPagoComparopoliza, urlCobroComparopoliza } from "../src/lib/pagos/comparopoliza.ts";

const CORREDOR = "0b8f3c2e-1a2b-4c3d-8e9f-0a1b2c3d4e5f";
const REF = `cp_${CORREDOR}_a1b2c3`;

// Esquema mínimo de la base comparopoliza (sus migraciones viven en el proyecto de Comparopóliza).
const base = async () => {
  const pg = new PGlite();
  await pg.exec(`
    create table corredores_perfil (id uuid primary key, plan_suscripcion text not null default 'freemium',
      plan_vence timestamptz, plan_origen text, updated_at timestamptz);
    create table pagos (id text primary key, corredor_id uuid not null references corredores_perfil(id), proveedor text not null,
      monto_centavos bigint, moneda text, detalle text, created_at timestamptz not null default now());
    insert into corredores_perfil (id) values ('${CORREDOR}');`);
  return { pg, q: async (t, p) => (await pg.query(t, p)).rows };
};
const tx = (extra = {}) => ({ id: "1-1", reference: REF, status: "APPROVED", currency: "COP", amount_in_cents: 9_500_000, ...extra });

test("un pago aprobado de 95.000 COP da un mes de Pro, y el mismo aviso repetido no suma otro", async () => {
  const { pg, q } = await base();
  assert.equal(await aplicarPagoComparopoliza(tx(), q), "pro-un-mes");
  assert.equal(await aplicarPagoComparopoliza(tx(), q), "repetido-o-sin-corredor");
  const [p] = await q("select plan_suscripcion, plan_origen, plan_vence > now() + interval '27 days' as dura from corredores_perfil");
  assert.deepEqual(p, { plan_suscripcion: "pro", plan_origen: "wompi", dura: true });
  assert.equal(await aplicarPagoComparopoliza(tx({ id: "1-2" }), q), "pro-un-mes");
  const [d] = await q("select plan_vence > now() + interval '57 days' as dos from corredores_perfil");
  assert.equal(d.dos, true);
  await pg.close();
});

test("no da Pro con otro monto, otra moneda, sin aprobar o con referencia ajena", async () => {
  const { pg, q } = await base();
  assert.equal(await aplicarPagoComparopoliza(tx({ amount_in_cents: 8_400_000 }), q), "monto-distinto");
  assert.equal(await aplicarPagoComparopoliza(tx({ currency: "USD" }), q), "monto-distinto");
  assert.equal(await aplicarPagoComparopoliza(tx({ status: "DECLINED" }), q), "sin-aprobar");
  assert.equal(await aplicarPagoComparopoliza(tx({ reference: "lrm_ebook-pm_abc" }), q), "referencia-ajena");
  const [p] = await q("select plan_suscripcion from corredores_perfil");
  assert.equal(p.plan_suscripcion, "freemium");
  await pg.close();
});

test("el checkout lleva monto fijo y firma de integridad, y no sale sin llaves", () => {
  delete process.env.WOMPI_LLAVE_PUBLICA;
  assert.equal(urlCobroComparopoliza(REF, "a@b.co"), null);
  process.env.WOMPI_LLAVE_PUBLICA = "pub_test_x";
  process.env.WOMPI_SECRETO_INTEGRIDAD = "int_x";
  assert.equal(urlCobroComparopoliza("cp_no-es-uuid_1", "a@b.co"), null);
  const u = new URL(urlCobroComparopoliza(REF, "a@b.co"));
  assert.equal(u.searchParams.get("amount-in-cents"), "9500000");
  assert.equal(u.searchParams.get("signature:integrity"), createHash("sha256").update(`${REF}9500000COPint_x`).digest("hex"));
  assert.equal(u.searchParams.get("redirect-url"), "https://lucirme.com/comparopoliza/configuracion?pago=wompi");
});

test("un pago de 62.000 COP con referencia cpe_ da un mes de Esencial, y 95.000 con cpe_ no", async () => {
  const { pg, q } = await base();
  const ref = `cpe_${CORREDOR}_d4e5f6`;
  assert.equal(await aplicarPagoComparopoliza(tx({ reference: ref, amount_in_cents: 9_500_000 }), q), "monto-distinto");
  assert.equal(await aplicarPagoComparopoliza(tx({ reference: ref, amount_in_cents: 6_200_000 }), q), "esencial-un-mes");
  const [p] = await q("select plan_suscripcion, plan_vence > now() + interval '27 days' as dura from corredores_perfil");
  assert.deepEqual(p, { plan_suscripcion: "esencial", dura: true });
  await pg.close();
});

test("el checkout de Esencial lleva 62.000 COP", () => {
  process.env.WOMPI_LLAVE_PUBLICA = "pub_test_x";
  process.env.WOMPI_SECRETO_INTEGRIDAD = "int_x";
  const ref = `cpe_${CORREDOR}_d4e5f6`;
  const u = new URL(urlCobroComparopoliza(ref, ""));
  assert.equal(u.searchParams.get("amount-in-cents"), "6200000");
  assert.equal(u.searchParams.get("signature:integrity"), createHash("sha256").update(`${ref}6200000COPint_x`).digest("hex"));
});
