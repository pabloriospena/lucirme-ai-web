import { test } from "node:test";
import assert from "node:assert/strict";
import { caminoDeSlug, camposDeCamino, pasoGratisDe, quitarDeCaminos, sincronizarCamino, siguienteDe } from "../src/lib/mailerlite-camino.ts";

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

test("el siguiente paso va con la dirección completa, también en Evidencia", () => {
  assert.match(siguienteDe("ruta-claude-paso-1").url, /^https:\/\/lucirme\.com\/ruta-claude\//);
  const e = siguienteDe("ruta-evidencia-paso-0");
  assert.ok(e);
  assert.equal(e.url, "https://lucirme.com/ruta-evidencia/paso-1");
});

test("solo los pasos gratis guardan que se abrieron", () => {
  assert.equal(pasoGratisDe("/ruta-claude/paso-0/"), "ruta-claude-paso-0");
  assert.equal(pasoGratisDe("/ruta-evidencia/paso-1"), "ruta-evidencia-paso-1");
  assert.equal(pasoGratisDe("/ruta-evidencia/paso-2"), undefined);
  assert.equal(pasoGratisDe("/ruta-claude/paso-5"), undefined);
  assert.equal(pasoGratisDe("/recursos"), undefined);
});

test("al desmarcar la casilla sale de los dos grupos de camino", async () => {
  process.env.MAILERLITE_SYNC_CAMINOS = "1";
  process.env.MAILERLITE_API_KEY = "k";
  process.env.MAILERLITE_GROUP_CLAUDE = "g1";
  process.env.MAILERLITE_GROUP_EVIDENCIA = "g2";
  const llamadas = [];
  const r = await quitarDeCaminos("a@b.co", async (u, o = {}) => {
    llamadas.push(`${o.method ?? "GET"} ${u}`);
    return u.endsWith("a%40b.co") ? { ok: true, status: 200, json: async () => ({ data: { id: "s1" } }) } : { ok: true, status: 204 };
  });
  assert.equal(r, "quitado");
  assert.deepEqual(llamadas.slice(1), ["DELETE https://connect.mailerlite.com/api/subscribers/s1/groups/g1", "DELETE https://connect.mailerlite.com/api/subscribers/s1/groups/g2"]);
  assert.equal(await quitarDeCaminos("x@y.co", async () => ({ ok: false, status: 404 })), "no-existe");
});
