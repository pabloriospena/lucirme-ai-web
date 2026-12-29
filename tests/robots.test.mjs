import { test } from "node:test";
import assert from "node:assert/strict";
import { esTextoAlAzar, motivosDeRobot } from "../src/lib/robots.ts";

test("los nombres de personas pasan", () => {
  for (const n of ["Ana Ruiz", "Juan Sebastian", "MariaJoseDeLaCruz", "christopher", "CHRISTOPHER", "DeAndreMcCallum", "LuciRMeAiSas"]) {
    assert.equal(esTextoAlAzar(n), false, n);
  }
});

test("las letras al azar se marcan", () => {
  for (const n of ["qXvTRmaPLwKdZe", "hjKTwqPLmnZxcVb", "bRtkQwpzLmNhgFd"]) assert.equal(esTextoAlAzar(n), true, n);
});

test("cada señal por separado, y un envío normal no tiene ninguna", () => {
  const normal = { email: "ana.ruiz@empresa.co", nombre: "Ana", propuesta: "Resumir reuniones", trampa: "", ms: 25000 };
  assert.deepEqual(motivosDeRobot(normal), []);
  assert.deepEqual(motivosDeRobot({ ...normal, trampa: "x" }), ["trampa"]);
  assert.deepEqual(motivosDeRobot({ ...normal, ms: 400 }), ["rapido"]);
  assert.deepEqual(motivosDeRobot({ ...normal, email: "a.bc.d.efg.h.ij@correo.com" }), ["correo"]);
  assert.deepEqual(motivosDeRobot({ ...normal, ms: undefined }), []);
});
