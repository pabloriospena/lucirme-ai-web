import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { esDeComparopoliza, reenviarAComparopoliza } from "../src/lib/pagos/reenvio-comparopoliza.ts";

const aviso = (reference) => JSON.stringify({ event: "transaction.updated", data: { transaction: { id: "1-1", reference, status: "APPROVED" } }, timestamp: 1 });

const servidor = async (status) => {
  const visto = {};
  const s = createServer((req, res) => {
    let cuerpo = "";
    req.on("data", (c) => (cuerpo += c));
    req.on("end", () => { Object.assign(visto, { cuerpo, checksum: req.headers["x-event-checksum"] }); res.writeHead(status).end("{}"); });
  });
  await new Promise((r) => s.listen(0, r));
  process.env.COMPAROPOLIZA_AVISOS_WOMPI = `http://127.0.0.1:${s.address().port}/`;
  return { s, visto };
};

test("solo las referencias cp_ son de Comparopóliza", () => {
  assert.equal(esDeComparopoliza(aviso("cp_123_abc")), true);
  assert.equal(esDeComparopoliza(aviso("lrm_atajos-ia_abc")), false);
  assert.equal(esDeComparopoliza("no es json"), false);
});

test("reenvía el cuerpo y la firma de Wompi sin cambiarlos", async () => {
  const { s, visto } = await servidor(200);
  const texto = aviso("cp_123_abc");
  const r = await reenviarAComparopoliza(texto, "abc123");
  s.close();
  assert.equal(r.status, 200);
  assert.equal(visto.cuerpo, texto);
  assert.equal(visto.checksum, "abc123");
});

test("si Comparopóliza no lo recibe responde 502 para que Wompi reintente", async () => {
  const { s } = await servidor(401);
  const r = await reenviarAComparopoliza(aviso("cp_1_a"), null);
  s.close();
  assert.equal(r.status, 502);
});
