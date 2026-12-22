// Formato del contenido de pago (src/lib/contenido-md.ts). Los textos de aquí son de ejemplo, no contenido de pago.
import { test } from "node:test";
import assert from "node:assert/strict";
import { bloquesDe, indiceDe, modulosDe, trozosDe } from "../src/lib/contenido-md.ts";

test("convierte párrafos, listas, tablas, notas y prompts", () => {
  const b = bloquesDe("Uno\ndos\n\n### Sub\n- a\n- b\n\n3. tres\n4. cuatro\n\n| X | Y |\n| --- | --- |\n| 1 | 2 |\n> ojo\n\n```\n- no es lista\n| ni tabla\n```\n");
  assert.deepEqual(b.map((x) => x.tipo), ["p", "h3", "lista", "lista", "tabla", "nota", "prompt"]);
  assert.equal(b[0].texto, "Uno dos");
  assert.equal(b[3].desde, 3);
  assert.deepEqual(b[4].filas, [["1", "2"]]);
  assert.equal(b[6].texto, "- no es lista\n| ni tabla");
});

test("solo acepta enlaces https y deja las etiquetas como texto", () => {
  assert.deepEqual(trozosDe("<b>x</b> [a](javascript:alert(1))"), [{ tipo: "texto", texto: "<b>x</b> [a](javascript:alert(1))" }]);
  assert.deepEqual(trozosDe("**y** [z](https://ejemplo.co)").map((t) => t.tipo), ["fuerte", "texto", "enlace"]);
});

test("módulos en orden e índice por categoría", () => {
  const s = [{ titulo: "a", categoria: "C1", modulo: "M1" }, { titulo: "b", categoria: "C2", modulo: "M2" }, { titulo: "c", categoria: "C1", modulo: "M1" }];
  assert.deepEqual(modulosDe(s), ["M1", "M2"]);
  assert.deepEqual(indiceDe(s).map((g) => [g.categoria, g.items.map((i) => i.id)]), [["C1", ["s1", "s3"]], ["C2", ["s2"]]]);
  assert.deepEqual(indiceDe([{ titulo: "corta" }]), []);
});
