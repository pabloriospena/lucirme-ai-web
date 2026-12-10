import { test } from "node:test";
import assert from "node:assert/strict";
import { caminoDeSlug, camposDeCamino, sincronizarCamino, siguienteDe } from "../src/lib/mailerlite-camino.ts";

const db = (activa, utm = "instagram") => async (partes) => {
  const sql = partes.join("?");
  if (sql.includes("preferencias")) return activa === undefined ? [] : [{ activa }];
  return [{ origen_utm_source: utm }];
};
const p = { usuarioId: "u1", email: "a@b.co", slug: "ruta-claude-paso-1" };

test("el camino sale del slug", () => {
  assert.equal(caminoDeSlug("ruta-claude-paso-2"), "claude");
  assert.equal(caminoDeSlug("ruta-evidencia-paso-1"), "evidencia");
  assert.equal(caminoDeSlug("otra-cosa"), undefined);
});

test("apagado por defecto y sin casilla no se envía nada", async () => {
  delete process.env.MAILERLITE_SYNC_CAMINOS;
  assert.equal(await sincronizarCamino(db(true), p, async () => assert.fail("no debe enviar")), "apagado");
  process.env.MAILERLITE_SYNC_CAMINOS = "1";
  assert.equal(await sincronizarCamino(db(false), p, async () => assert.fail("no debe enviar")), "sin-casilla");
  assert.equal(await sincronizarCamino(db(undefined), p, async () => assert.fail("no debe enviar")), "sin-casilla");
});

test("con casilla y envío encendido manda grupo y campos", async () => {
  process.env.MAILERLITE_SYNC_CAMINOS = "1";
  process.env.MAILERLITE_API_KEY = "k";
  process.env.MAILERLITE_GROUP_CLAUDE = "g1";
  let cuerpo;
  const r = await sincronizarCamino(db(true), p, async (_u, o) => ((cuerpo = JSON.parse(o.body)), { ok: true }));
  assert.equal(r, "enviado");
  assert.deepEqual(cuerpo.groups, ["g1"]);
  assert.equal(cuerpo.fields.camino, "claude");
  assert.equal(cuerpo.fields.utm_source_ruta_web, "instagram");
  assert.ok(cuerpo.fields.siguiente_paso_titulo);
});

test("siguiente paso y campos", () => {
  assert.ok(siguienteDe("ruta-claude-paso-1"));
  assert.deepEqual(camposDeCamino("claude", "x", null), { camino: "claude", paso: "x" });
});
