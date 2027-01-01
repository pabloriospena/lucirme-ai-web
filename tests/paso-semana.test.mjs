// Tu paso de la semana y la fecha de la invitación en Metas (1 ene 2027). Sin red.
import { test } from "node:test";
import assert from "node:assert/strict";
import { pasoDeLaSemana } from "../src/lib/paso-semana.ts";
import { invitaEnMetas, enlaceInvitar } from "../src/lib/invitacion-resultado.ts";

const camino = (s) => ({ s, t: s, p: [1, 2, 3].map((n) => ({ s: `${s}/paso-${n}`, t: `Paso ${n}`, u: `/camino/${s}/paso-${n}` })) });
const caminos = [camino("a"), camino("b")];
const de = (m) => pasoDeLaSemana(caminos, { hechos: {}, hoy: "2027-01-10", ...m });

test("sin nada que recordar no sale", () => assert.equal(de({}), undefined));

test("sin camino empezado sale el primer paso del camino de la meta", () => {
  assert.equal(de({ meta: "b" }).paso.s, "b/paso-1");
});

test("sale el siguiente sin hacer del camino abierto y avisa si marcó uno esta semana", () => {
  const r = de({ ultimo: "/camino/a/paso-1/", hechos: { "a/paso-1": "2027-01-09" }, meta: "b" });
  assert.equal(r.paso.s, "a/paso-2");
  assert.equal(r.numero, 2);
  assert.equal(r.reciente, true);
  assert.equal(de({ ultimo: "/camino/a/paso-1", hechos: { "a/paso-1": "2027-01-01" } }).reciente, false);
});

test("con el camino terminado pasa al de la meta", () => {
  const hechos = { "a/paso-1": "", "a/paso-2": "", "a/paso-3": "" };
  assert.equal(de({ ultimo: "/camino/a/paso-3", hechos, meta: "b" }).paso.s, "b/paso-1");
  assert.equal(de({ ultimo: "/camino/a/paso-3", hechos }), undefined);
});

test("con cuenta no repite lo aplicado", () => {
  assert.equal(de({ meta: "a", aplicados: ["a/paso-1", "a/paso-2"] }).paso.s, "a/paso-3");
});

test("la invitación en Metas sale desde el 6 de enero en Colombia", () => {
  assert.equal(invitaEnMetas(new Date("2027-01-05T23:59:00-05:00")), false);
  assert.equal(invitaEnMetas(new Date("2027-01-06T00:00:00-05:00")), true);
  assert.match(enlaceInvitar("https://lucirme.com", "/metas", "metas", "abc123"), /\/metas\?ref=abc123&utm_source=invitacion&utm_medium=referido&utm_campaign=metas$/);
});
