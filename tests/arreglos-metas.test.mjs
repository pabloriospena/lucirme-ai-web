// Primer paso de cada meta (31 dic 2026). Sin red.
import { test } from "node:test";
import assert from "node:assert/strict";
import { huecosDe, armarTexto } from "../src/lib/prompt-listo.ts";
import { caminoNuevoPorSlug } from "../src/data/caminos-nuevos.ts";

test("el paso 1 de Crear tiene cinco campos y el paso 2 reutiliza cuatro", () => {
  const camino = caminoNuevoPorSlug("primera-herramienta");
  const prompt = (n) => camino.pasos[n].secciones.find((s) => s.prompt).prompt;
  const uno = prompt(0), claves = huecosDe(uno.texto).map((h) => h.clave);
  assert.equal(claves.length, 5);
  assert.deepEqual(Object.keys(uno.etiquetas).sort(), [...claves].sort());
  const dos = huecosDe(prompt(1).texto).map((h) => h.clave);
  assert.ok(dos.every((c) => claves.includes(c)), dos.join());
  assert.match(armarTexto(uno.texto, { "QUIÉN": "mis clientes" }), /Es para mis clientes\./);
});
