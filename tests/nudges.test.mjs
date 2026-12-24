// El empujón a Premium: todos los caminos tienen el suyo, con adelanto y con la voz de la web.
import { test } from "node:test";
import assert from "node:assert/strict";
import { FRASES_NUDGE, frasesDe, nudgeDe, ultimoGratis } from "../src/data/nudges.ts";
import { CAMINOS_CON_LAB } from "../src/data/labs-camino.ts";
import { CAMINOS_NUEVOS } from "../src/data/caminos-nuevos.ts";

test("cada camino tiene a qué lleva y un adelanto", () => {
  for (const c of CAMINOS_CON_LAB) {
    const n = nudgeDe(c);
    assert.ok(n?.lleva && n.aprendes.length >= 1, c);
  }
});

test("solo puntos, comas, admiración e interrogación, y sin lleva repetido", () => {
  const todos = CAMINOS_CON_LAB.map(nudgeDe);
  for (const t of [...FRASES_NUDGE.map((f) => f.texto), ...todos.flatMap((n) => [n.lleva, ...n.aprendes])]) assert.doesNotMatch(t, /[:;()"“”«»—–]/, t);
  assert.equal(new Set(todos.map((n) => n.lleva)).size, todos.length);
});

test("el último paso gratis existe en cada camino nuevo", () => {
  for (const c of CAMINOS_NUEVOS) assert.ok(ultimoGratis(c.pasos) >= 1, c.slug);
});

test("son 40 frases y las condicionadas solo salen donde son ciertas", () => {
  assert.equal(FRASES_NUDGE.length, 40);
  const textos = (c) => frasesDe(c).map((f) => f.texto);
  for (const c of CAMINOS_CON_LAB) assert.ok(frasesDe(c).length >= 20, c);
  for (const c of CAMINOS_CON_LAB) assert.ok(!frasesDe(c).some((f) => f.numero === 21), c);
  assert.ok(!textos("que-no-te-enganen").includes("Lo que sigue se hace con tus propios datos."));
  assert.ok(!textos("fotos-con-ia").includes("Lo que hoy haces a mano puede llegar solo."));
  assert.ok(textos("automatizar").includes("Lo que hoy haces a mano puede llegar solo."));
  assert.ok(!textos("automatizar").includes("Aprender IA da puntos. Aplicarla da tiempo."));
});
