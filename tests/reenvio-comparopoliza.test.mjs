import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createHmac } from "node:crypto";
import { esDeComparopoliza, reenviarAComparopoliza } from "../src/lib/pagos/reenvio-comparopoliza.ts";

const aviso = (reference) => JSON.stringify({ event: "transaction.updated", data: { transaction: { id: "1-1", reference, status: "APPROVED" } }, timestamp: 1 });

test("solo las referencias cp_ son de Comparopóliza", () => {
  assert.equal(esDeComparopoliza(aviso("cp_123_abc")), true);
  assert.equal(esDeComparopoliza(aviso("lrm_atajos-ia_abc")), false);
  assert.equal(esDeComparopoliza("no es json"), false);
});

test("reenvía el cuerpo tal cual con la firma del secreto compartido", async () => {
  let recibido;
  const servidor = createServer((req, res) => {
    let cuerpo = "";
    req.on("data", (c) => (cuerpo += c));
    req.on("end", () => { recibido = { cuerpo, firma: req.headers["x-lucirme-reenvio"] }; res.writeHead(200).end("{}"); });
  });
  await new Promise((r) => servidor.listen(0, r));
  process.env.COMPAROPOLIZA_REENVIO_SECRETO = "secreto-prueba";
  process.env.COMPAROPOLIZA_AVISOS_WOMPI = `http://127.0.0.1:${servidor.address().port}/`;
  const texto = aviso("cp_123_abc");
  const r = await reenviarAComparopoliza(texto);
  servidor.close();
  assert.equal(r.status, 200);
  assert.equal(recibido.cuerpo, texto);
  assert.equal(recibido.firma, createHmac("sha256", "secreto-prueba").update(texto).digest("hex"));
});

test("sin secreto responde 503 para que Wompi reintente", async () => {
  delete process.env.COMPAROPOLIZA_REENVIO_SECRETO;
  assert.equal((await reenviarAComparopoliza(aviso("cp_1_a"))).status, 503);
});
