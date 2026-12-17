// Pruebas del corte C de LuciRMe Teams: precios, referencia de Wompi, aplicar pagos, subir y bajar de plan,
// Polar, cancelar y la lista para facturar, contra PGlite. No llama a Wompi ni a Polar.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import * as X from "../src/lib/empresas.ts";
import * as T from "../src/lib/pagos-teams.ts";

const PABLO = { email: "admin@prueba.co" };
const ANA = { email: "ana@ferreteria.co" };
const EMPRESA = { empresa: "Ferretería", nombre: "Ana", cargo: "Gerente", personas: "8", pais: "Colombia", plan: "autonomo" };
const FACTURA = { razonSocial: "Ferretería Ana SAS", nit: "900123456-1", correo: "Contabilidad@Ferreteria.co" };

const preparar = async () => {
  const pg = new PGlite();
  for (const m of ["012_equipos.sql", "016_equipo_sesiones.sql", "017_empresas_teams.sql", "018_equipo_invitar.sql", "019_equipo_cobro.sql", "020_equipo_evidencias.sql", "021_plan_ajustes.sql"]) {
    const sql = readFileSync(new URL(`../db/${m}`, import.meta.url), "utf8");
    await pg.exec(sql);
    await pg.exec(sql);
  }
  const db = async (partes, ...valores) => (await pg.query(partes.reduce((s, x, i) => s + "$" + i + x), valores)).rows;
  await db`insert into portal_admins values (${PABLO.email})`;
  const id = (await X.crearEmpresa(db, ANA, EMPRESA)).id;
  return { db, id };
};
const pago = (id, extra) => ({ id: `wompi:${Math.random()}`, equipoId: id, proveedor: "wompi", plan: "autonomo", meses: 1, personas: 8, monto: 350000, moneda: "COP", referencia: "r", ...extra });
const empresa = async (db, id) => (await db`
  select plan, estado, to_char(pagado_hasta, 'YYYY-MM-DD') as hasta, plan_siguiente, to_char(cambio_el, 'YYYY-MM-DD') as cambio,
    (select to_char(acceso_hasta, 'YYYY-MM-DD') from equipos where id = equipo_id) as acceso
  from equipo_empresas where equipo_id = ${id}`)[0];

test("precios: plan más personas extra, 12 meses al precio de 10, Asíncrono desde 3 meses", () => {
  assert.equal(T.valorPeriodo("autonomo", 1, 8), 350000);
  assert.equal(T.valorPeriodo("autonomo", 1, 12), 350000 + 2 * 12000);
  assert.equal(T.valorPeriodo("asincrono", 12, 10), 9000000);
  assert.equal(T.valorPeriodo("asincrono", 1, 10, "USD"), 299);
  assert.deepEqual(T.mesesValidos("asincrono"), [3, 12]);
  assert.deepEqual(T.mesesValidos("autonomo"), [1, 3, 12]);
});

test("fechas: sumar meses respeta el fin de mes", () => {
  assert.equal(T.sumarMeses("2026-01-31", 1), "2026-02-28");
  assert.equal(T.sumarMeses("2026-12-16", 12), "2027-12-16");
  assert.equal(T.sumarDias("2026-12-31", 1), "2027-01-01");
});

test("la referencia de Wompi lleva plan, meses y personas, y rechaza combinaciones que no se venden", () => {
  const id = "11111111-2222-4333-8444-555555555555";
  const r = T.referenciaWompi(id, "asincrono", 3, 14);
  assert.deepEqual(T.leerReferencia(r), { equipoId: id, plan: "asincrono", meses: 3, personas: 14 });
  assert.equal(T.leerReferencia(`lt_${id}_s1p10_abcdef`), null, "Asíncrono no se vende por un mes");
  assert.equal(T.leerReferencia(`lt_${id}_a2p10_abcdef`), null);
  assert.equal(T.leerReferencia("lrm_curso_abc"), null);
});

test("factura obligatoria antes de pagar; solo el líder la guarda", async () => {
  const { db, id } = await preparar();
  assert.equal((await T.prepararPago(db, ANA, id, { proveedor: "wompi", plan: "autonomo", meses: 1 })).ok, false);
  assert.equal((await T.guardarFactura(db, { email: "otro@x.co" }, id, FACTURA)).ok, false);
  assert.equal((await T.guardarFactura(db, ANA, id, { ...FACTURA, correo: "sin-arroba" })).ok, false);
  assert.ok((await T.guardarFactura(db, ANA, id, FACTURA)).ok);
  const c = await T.verCobro(db, ANA, id);
  assert.equal(c.factura.correo, "contabilidad@ferreteria.co");
  assert.ok(T.facturaCompleta(c));
});

test("el aviso de Wompi activa la empresa una sola vez y solo con el monto exacto", async () => {
  const { db, id } = await preparar();
  await T.guardarFactura(db, ANA, id, FACTURA);
  const ref = T.referenciaWompi(id, "autonomo", 3, 8);
  const tx = { id: "tx-1", reference: ref, status: "APPROVED", currency: "COP", amount_in_cents: 1050000 * 100 };
  assert.equal(await T.aplicarWompiTeams(db, { ...tx, amount_in_cents: 100 }), "monto-distinto");
  assert.equal(await T.aplicarWompiTeams(db, { ...tx, status: "DECLINED" }), "sin-aprobar");
  assert.equal(await T.aplicarWompiTeams(db, tx), "activado");
  assert.equal(await T.aplicarWompiTeams(db, tx), "repetido");
  const e = await empresa(db, id);
  assert.equal(e.estado, "activa");
  assert.equal(e.plan, "autonomo");
  assert.equal(e.acceso, T.sumarDias(e.hasta, T.GRACIA_DIAS));
  assert.ok(await T.pagoConfirmado(db, ANA, id, "tx-1"));
  const lista = await T.pagosPorFacturar(db, PABLO);
  assert.equal(lista.length, 1);
  assert.equal(lista[0].nit, "900123456-1");
  assert.equal(await T.pagosPorFacturar(db, ANA), undefined);
  assert.ok((await T.marcarFacturado(db, PABLO, lista[0].id)).ok);
  assert.equal((await T.pagosPorFacturar(db, PABLO)).length, 0);
});

test("renovar suma al final; subir arranca hoy y convierte lo que sobraba; bajar espera al fin del periodo", async () => {
  const { db, id } = await preparar();
  assert.equal(await T.aplicarPago(db, pago(id), "2027-01-10"), "activado");
  assert.equal((await empresa(db, id)).hasta, "2027-02-09");
  assert.equal(await T.aplicarPago(db, pago(id), "2027-01-20"), "renovado");
  assert.equal((await empresa(db, id)).hasta, "2027-03-09");
  // Quedan 48 días de Autónomo, que al precio de Asíncrono son 18.
  assert.equal(await T.aplicarPago(db, pago(id, { plan: "asincrono", meses: 3, monto: 2700000 }), "2027-01-20"), "subio");
  let e = await empresa(db, id);
  assert.equal(e.plan, "asincrono");
  assert.equal(e.hasta, T.sumarDias("2027-04-20", 18 - 1));
  assert.equal(await T.aplicarPago(db, pago(id, { meses: 1 }), "2027-02-01"), "bajara");
  e = await empresa(db, id);
  assert.equal(e.plan, "asincrono");
  assert.equal(e.plan_siguiente, "autonomo");
  assert.equal(e.cambio, "2027-05-08");
  await T.sincronizarPlan(db, id, "2027-05-07");
  assert.equal((await empresa(db, id)).plan, "asincrono");
  await T.sincronizarPlan(db, id, "2027-05-08");
  e = await empresa(db, id);
  assert.equal(e.plan, "autonomo");
  assert.equal(e.plan_siguiente, null);
});

test("Polar reconoce el primer cobro por el correo y los siguientes por la suscripción", async () => {
  const antes = process.env.POLAR_TEAMS;
  process.env.POLAR_TEAMS = JSON.stringify({
    autonomo: { enlace: "https://buy.polar.sh/polar_cl_a", producto: "prod-a" },
    asincrono: { enlace: "https://buy.polar.sh/polar_cl_s", producto: "prod-s" },
  });
  try {
    const { db, id } = await preparar();
    await db`update equipo_empresas set pais = 'México' where equipo_id = ${id}`;
    await T.guardarFactura(db, ANA, id, FACTURA);
    const p = await T.prepararPago(db, ANA, id, { proveedor: "polar", plan: "autonomo" });
    assert.ok(p.ok);
    assert.match(p.enlace, /customer_email=ana%40ferreteria\.co/);
    const orden = (oid, reason) => ({ type: "order.paid", data: { id: oid, product_id: "prod-a", subscription_id: "sub-1", billing_reason: reason, total_amount: 12900, customer: { email: "ANA@ferreteria.co" } } });
    assert.equal(await T.aplicarPolarTeams(db, orden("o-1", "subscription_create")), "activado");
    assert.equal(await T.aplicarPolarTeams(db, orden("o-1", "subscription_create")), "repetido");
    assert.equal(await T.aplicarPolarTeams(db, orden("o-2", "subscription_cycle")), "renovado");
    assert.equal(await T.aplicarPolarTeams(db, orden("o-3", "subscription_update")), "prorrateo-sin-cambio");
    assert.equal(await T.aplicarPolarTeams(db, { type: "subscription.updated", data: { id: "sub-1", product_id: "prod-s" } }), "actualizado");
    assert.equal((await empresa(db, id)).plan, "asincrono");
    assert.equal(await T.aplicarPolarTeams(db, { type: "subscription.canceled", data: { id: "sub-1", product_id: "prod-s" } }), "cancelado");
    assert.ok((await T.verCobro(db, ANA, id)).cancelada);
    assert.equal(await T.aplicarPolarTeams(db, { type: "order.paid", data: { id: "o-9", product_id: "otro" } }), "producto-ajeno");
    assert.equal((await T.pagosPorFacturar(db, PABLO))[0].monto, 129);
  } finally {
    if (antes === undefined) delete process.env.POLAR_TEAMS; else process.env.POLAR_TEAMS = antes;
  }
});

test("cancelar pide el motivo y solo sirve con un periodo pagado", async () => {
  const { db, id } = await preparar();
  assert.equal((await T.cancelar(db, ANA, id, "caro")).ok, false, "sin pagos no hay qué cancelar");
  await T.aplicarPago(db, pago(id));
  assert.equal((await T.cancelar(db, ANA, id, "  ")).ok, false);
  assert.ok((await T.cancelar(db, ANA, id, "Lo vamos a pausar")).ok);
  const c = await T.verCobro(db, ANA, id);
  assert.ok(c.cancelada);
  assert.equal(c.estado, "activa", "el acceso sigue hasta el fin de lo pagado");
});

test("si el equipo crece a mitad del periodo en pesos, se paga solo lo que falta del periodo", async () => {
  const { db, id } = await preparar();
  await T.guardarFactura(db, ANA, id, FACTURA);
  const hoy = T.hoyBogota();
  await T.aplicarPago(db, pago(id, { personas: 10 }), hoy);
  for (let i = 0; i < 13; i++) await db`insert into equipo_miembros (equipo_id, email, nombre, rol) values (${id}, ${`p${i}@ferreteria.co`}, ${`P${i}`}, 'integrante')`;
  const c = await T.verCobro(db, ANA, id);
  assert.equal(c.personas, 14);
  const f = T.faltan(c, hoy);
  assert.deepEqual([f.de, f.a], [10, 14]);
  assert.equal(f.valor, T.valorPersonas(f.dias, 10, 14));
  assert.equal(T.valorPersonas(30, 10, 14), 48000, "4 personas extra por un mes completo");
  const r = T.referenciaPersonas(id, f.dias, 10, 14);
  const tx = { id: "tx-p", reference: r, status: "APPROVED", currency: "COP", amount_in_cents: f.valor * 100 };
  assert.equal(await T.aplicarWompiTeams(db, { ...tx, amount_in_cents: 1 }), "monto-distinto");
  assert.equal(await T.aplicarWompiTeams(db, tx), "personas");
  assert.equal(await T.aplicarWompiTeams(db, tx), "repetido");
  assert.equal(T.faltan(await T.verCobro(db, ANA, id), hoy), undefined);
  assert.equal((await T.pagosPorFacturar(db, PABLO)).find((x) => x.id === "wompi:tx-p").concepto, "personas");
  assert.equal(T.leerReferenciaPersonas(`lt_${id}_e10p14t12_abcdef`), null, "no se paga por bajar personas");
});
