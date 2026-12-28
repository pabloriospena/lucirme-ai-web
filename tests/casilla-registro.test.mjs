import { test } from "node:test";
import assert from "node:assert/strict";
import { aceptarCorreosAlRegistrarse } from "../src/lib/casilla-registro.ts";
import { inscribirCuenta, quitarDeCaminos } from "../src/lib/mailerlite-camino.ts";

const base = (activa) => {
  const escritas = [];
  const db = async (partes, ...valores) => {
    const q = partes.join("?");
    if (q.includes("insert into preferencias")) escritas.push(valores);
    if (q.includes("from preferencias")) return activa === undefined && !escritas.length ? [] : [{ activa: activa ?? true }];
    return [{ origen_utm_source: null }];
  };
  return { db, escritas };
};
const persona = { usuarioId: "u1", email: "a@b.co" };
const entorno = () => {
  process.env.MAILERLITE_SYNC_CAMINOS = "1";
  process.env.MAILERLITE_API_KEY = "k";
  delete process.env.MAILERLITE_GROUP_CUENTAS;
  process.env.MAILERLITE_GROUP_EVIDENCIA = "ge";
};
const espia = () => {
  const cuerpos = [];
  return { cuerpos, enviar: async (_u, o) => (cuerpos.push(JSON.parse(o.body)), { ok: true }) };
};

test("guarda el consentimiento antes de enviar y entra sin grupo", async () => {
  entorno();
  const { db, escritas } = base();
  const orden = [];
  const e = espia();
  const r = await aceptarCorreosAlRegistrarse(db, persona, {
    registrar: async (email, formulario) => (orden.push(["autorizacion", email, formulario]), true),
    enviar: async (u, o) => (orden.push(["mailerlite"]), e.enviar(u, o)),
  });
  assert.equal(r, "aplicada");
  assert.deepEqual(orden, [["autorizacion", "a@b.co", "correos"], ["mailerlite"]]);
  assert.deepEqual(escritas, [["u1", "correos-contenido", true]]);
  assert.deepEqual(e.cuerpos, [{ email: "a@b.co" }]);
});

test("si el consentimiento no queda guardado no se envía nada", async () => {
  entorno();
  const { db, escritas } = base();
  const r = await aceptarCorreosAlRegistrarse(db, persona, { registrar: async () => false, enviar: async () => assert.fail("no debe enviar") });
  assert.equal(r, "sin-guardar");
  assert.equal(escritas.length, 0);
});

test("quien ya la tenía marcada no se vuelve a anotar", async () => {
  entorno();
  const { db } = base(true);
  const r = await aceptarCorreosAlRegistrarse(db, persona, { registrar: async () => assert.fail("no debe anotar"), enviar: async () => assert.fail("no debe enviar") });
  assert.equal(r, "ya-tenia");
});

test("desde un paso gratis de Evidencia entra también a su grupo", async () => {
  entorno();
  const { db } = base();
  const e = espia();
  await aceptarCorreosAlRegistrarse(db, { ...persona, desde: "/ruta-evidencia/paso-1" }, { registrar: async () => true, enviar: e.enviar });
  assert.equal(e.cuerpos.length, 2);
  assert.deepEqual(e.cuerpos[1].groups, ["ge"]);
});

test("con grupo de cuentas entra a él, y al desmarcar sale", async () => {
  entorno();
  process.env.MAILERLITE_GROUP_CUENTAS = "gc";
  const e = espia();
  assert.equal(await inscribirCuenta("a@b.co", e.enviar), "enviado");
  assert.deepEqual(e.cuerpos[0], { email: "a@b.co", groups: ["gc"] });
  const borrados = [];
  await quitarDeCaminos("a@b.co", async (u, o) => {
    if (o.method === "DELETE") borrados.push(u.split("/").pop());
    return { ok: true, status: 200, json: async () => ({ data: { id: "9" } }) };
  });
  assert.ok(borrados.includes("gc"));
});

test("con el envío apagado no toca MailerLite", async () => {
  entorno();
  delete process.env.MAILERLITE_SYNC_CAMINOS;
  assert.equal(await inscribirCuenta("a@b.co", async () => assert.fail("no debe enviar")), "apagado");
});

test("desde Metas guarda el texto de Metas y entra también a su grupo, y al desmarcar sale", async () => {
  entorno();
  process.env.MAILERLITE_GROUP_CUENTAS = "gc";
  process.env.MAILERLITE_GROUP_METAS = "gm";
  const { db } = base();
  const e = espia();
  const anotado = [];
  await aceptarCorreosAlRegistrarse(db, { ...persona, desde: "/metas/mi-ano" }, { registrar: async (_c, f) => (anotado.push(f), true), enviar: e.enviar });
  assert.deepEqual(anotado, ["correosMetas"]);
  assert.deepEqual(e.cuerpos, [{ email: "a@b.co", groups: ["gc", "gm"] }]);
  const borrados = [];
  await quitarDeCaminos("a@b.co", async (u, o) => {
    if (o.method === "DELETE") borrados.push(u.split("/").pop());
    return { ok: true, status: 200, json: async () => ({ data: { id: "9" } }) };
  });
  assert.ok(borrados.includes("gm"));
  delete process.env.MAILERLITE_GROUP_METAS;
});
