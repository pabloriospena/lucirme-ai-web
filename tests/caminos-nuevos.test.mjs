// Caminos nuevos: cerrados en producción, sin texto de pago en el repo y con la voz de la web.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CAMINOS_NUEVOS, CAMINOS_NUEVOS_PUBLICADOS, CAMINOS_NUEVOS_PROBADOS, borradorNuevo, nuevoVisible } from "../src/data/caminos-nuevos.ts";
import { CAMINOS } from "../src/data/caminos.ts";

const textos = (v, clave = "") => {
  if (typeof v === "string") return ["slug", "url", "id"].includes(clave) ? [] : [v];
  if (Array.isArray(v)) return v.flatMap((x) => textos(x, clave));
  if (v && typeof v === "object") return Object.entries(v).flatMap(([k, x]) => textos(x, k));
  return [];
};

test("en producción no se ve ninguno hasta que entre a la lista de publicados", () => {
  const antes = process.env.VERCEL_ENV;
  process.env.VERCEL_ENV = "production";
  try {
    for (const c of CAMINOS_NUEVOS) assert.equal(nuevoVisible(c.slug), CAMINOS_NUEVOS_PUBLICADOS.includes(c.slug), c.slug);
  } finally {
    if (antes === undefined) delete process.env.VERCEL_ENV; else process.env.VERCEL_ENV = antes;
  }
});

test("lo publicado existe y lo sin probar sigue marcado como borrador", () => {
  const slugs = CAMINOS_NUEVOS.map((c) => c.slug);
  for (const s of CAMINOS_NUEVOS_PUBLICADOS) assert.ok(slugs.includes(s), s);
  assert.equal(new Set(CAMINOS_NUEVOS_PUBLICADOS).size, CAMINOS_NUEVOS_PUBLICADOS.length);
  for (const s of slugs) assert.equal(borradorNuevo(s), !CAMINOS_NUEVOS_PROBADOS.includes(s), s);
});

test("los slugs no chocan con los caminos que ya existen", () => {
  const usados = new Set([...CAMINOS.map((c) => c.slug), "claude", "evidencia", "web"]);
  for (const c of CAMINOS_NUEVOS) assert.ok(!usados.has(c.slug), c.slug);
  assert.equal(new Set(CAMINOS_NUEVOS.map((c) => c.slug)).size, CAMINOS_NUEVOS.length);
});

test("un paso de Premium no trae su texto y cada camino empieza gratis", () => {
  for (const c of CAMINOS_NUEVOS) {
    assert.ok(!c.pasos[0].soloPremium, c.slug);
    for (const p of c.pasos.filter((p) => p.soloPremium)) {
      assert.deepEqual(p.secciones, [], p.slug);
      assert.ok(p.adelanto?.length, p.slug);
    }
  }
});

test("solo puntos, comas, admiración e interrogación", () => {
  for (const t of textos(CAMINOS_NUEVOS)) assert.doesNotMatch(t, /[:;()"“”«»—–]/, t);
});
