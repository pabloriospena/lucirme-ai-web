// Entrada paso a paso de Premium Plus: lo que se recuerda y en qué página sale.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import * as R from "../src/lib/recorrido-plus.ts";

test("lee lo guardado y descarta lo que no sirve", () => {
  assert.equal(R.leerGuia(null), null);
  assert.equal(R.leerGuia("no es json"), null);
  assert.equal(R.leerGuia('{"herramienta":"otra"}'), null);
  assert.deepEqual(R.leerGuia('{"herramienta":"gastos","paso":9}'), { herramienta: "gastos", paso: 2, saltado: false });
});

test("sale solo en la herramienta elegida y no si se saltó", () => {
  const g = { herramienta: "arriendo", paso: 2, saltado: false };
  assert.deepEqual(R.guiaEn(g, "/arriendo-al-dia/crear/"), g);
  assert.equal(R.guiaEn(g, "/al-peso/tablero"), null);
  assert.equal(R.guiaEn({ ...g, saltado: true }, "/arriendo-al-dia/crear"), null);
  // Metas trae su propia guía.
  assert.equal(R.guiaEn({ herramienta: "metas", paso: 2, saltado: false }, "/metas"), null);
});

test("cada herramienta tiene su página", () => {
  for (const h of Object.values(R.HERRAMIENTAS)) {
    const base = new URL(`../src/pages${h.ruta}`, import.meta.url).pathname;
    assert.ok(existsSync(`${base}.astro`) || existsSync(`${base}/index.astro`), h.ruta);
  }
});
