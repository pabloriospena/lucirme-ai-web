// Marco único con puerta por metas: qué meta se reconoce, qué plan sale y que cada paso tenga su ficha.
// La meta se reconoce con palabras. No llama a ningún modelo ni a la red.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ANCLAS_ANTERIORES, armarPlan, CAMINO_BASE, metaDe, METAS } from "../src/lib/marco.ts";

const caminos = [
  { slug: "automatizar", titulo: "Automatiza tu primera tarea" },
  { slug: "excel-con-ia", titulo: "Excel con IA" },
  { slug: "presentaciones", titulo: "Presentaciones" },
  { slug: "correo-y-agenda", titulo: "Tu correo y tu agenda al día" },
  { slug: "preparar-clases", titulo: "Preparar clases" },
  { slug: "tus-cifras", titulo: "Tus cifras con IA, comprobadas" },
];
const plan = (texto, meta) => armarPlan(texto, meta, caminos, ["presentaciones"]);

test("lo escrito cae en la meta que corresponde", () => {
  const casos = [
    ["Quiero ahorrar para un viaje", "ordenar"],
    ["Organizar mi plata", "ordenar"],
    ["Tengo que renovar el contrato de arriendo", "ordenar"],
    ["Mejorar mis presentaciones", "aprender"],
    ["Quiero crear presentaciones más rápido", "aprender"],
    ["Contestar correos de clientes", "aprender"],
    ["Tengo una idea de negocio", "crear"],
    ["Quiero montar una app para mi empresa", "crear"],
    ["Que mi equipo use IA", "empresa"],
    ["Comparar cotizaciones de proveedores", "empresa"],
    ["Una plataforma para mi equipo", "empresa"],
    ["Aprender inteligencia artificial", "aprender"],
  ];
  for (const [texto, meta] of casos) assert.equal(metaDe(texto), meta, texto);
});

test("si no reconoce la meta no inventa un plan", () => {
  for (const t of ["", "asdfgh", "quiero ser feliz"]) assert.equal(plan(t), undefined, t);
});

test("aprender usa el camino del tema y ofrece el camino completo solo si existe", () => {
  assert.deepEqual(plan("Mejorar mis presentaciones"), { meta: "aprender", camino: "presentaciones", ruta: ["camino", "completo", "premium"] });
  assert.deepEqual(plan("Aprender Excel"), { meta: "aprender", camino: "excel-con-ia", ruta: ["camino", "premium"] });
  assert.equal(plan("", "aprender").camino, CAMINO_BASE);
  // Un tema que no está en la lista de palabras se busca en los nombres de los caminos.
  assert.equal(plan("preparar mis clases").camino, "preparar-clases");
});

test("cada meta elegida tiene su plan y lo escrito de otra meta no lo cambia", () => {
  assert.deepEqual(plan("", "crear").ruta, ["herramienta", "idea", "prototipo", "probar"]);
  assert.deepEqual(plan("", "ordenar").ruta, ["alpeso", "alertas", "plus"]);
  assert.deepEqual(plan("", "empresa").ruta, ["diagnostico", "autonomo", "asincrono"]);
  assert.deepEqual(plan("contrato de arriendo", "ordenar").ruta, ["arriendo", "contrato", "plus"]);
  assert.deepEqual(plan("contrato de arriendo", "empresa").ruta, ["diagnostico", "autonomo", "asincrono"]);
});

test("cada paso, cada ancla anterior y cada meta apuntan a una ficha o una meta que existe", () => {
  const fichas = readFileSync(new URL("../src/data/marco-fichas.ts", import.meta.url), "utf8");
  const claves = new Set([...fichas.matchAll(/clave: "([a-z-]+)"/g)].map((m) => m[1]));
  const textos = ["", "arriendo", "metas", "cotizaciones de proveedores para mi empresa", "propuesta para mi empresa", "presentaciones"];
  for (const meta of Object.keys(METAS)) for (const t of textos) for (const clave of plan(t, meta).ruta) assert.ok(claves.has(clave), clave);
  for (const ancla of Object.values(ANCLAS_ANTERIORES)) {
    const [tipo, ...resto] = ancla.split("-");
    assert.ok(tipo === "meta" ? Object.hasOwn(METAS, resto.join("-")) : claves.has(resto.join("-")), ancla);
  }
});

test("los textos de la puerta no dicen borrador y la meta escrita no se mide", () => {
  const puerta = readFileSync(new URL("../src/components/v2/PuertaMetas.astro", import.meta.url), "utf8");
  assert.ok(!/borrador/i.test(puerta));
  assert.ok(!/medir\([^)]*texto/.test(puerta), "el texto de la meta no va a la medición");
});
