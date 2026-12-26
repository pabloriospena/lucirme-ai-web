import { test } from "node:test";
import assert from "node:assert/strict";
import { buscar, palabrasDe } from "../src/lib/recursos-buscar.ts";
import { catalogo, HERRAMIENTAS_A_LA_VISTA, NECESIDADES, PARA_TI } from "../src/lib/recursos-catalogo.ts";
import { BASE, ordenarAperturas, recursoDe } from "../src/lib/recursos-aperturas.ts";
import { SEGMENTOS } from "../src/data/ruta-personas.ts";

const en = (env, fn) => {
  const antes = process.env.VERCEL_ENV;
  process.env.VERCEL_ENV = env;
  try { return fn(); } finally { antes === undefined ? delete process.env.VERCEL_ENV : (process.env.VERCEL_ENV = antes); }
};
const items = en("production", catalogo);
const ids = new Set(items.map((i) => i.id));
const salen = (q, mas = {}) => buscar(items, { q, ...mas }).map((i) => items[i].id);

test("el catálogo no repite direcciones y todo tiene a dónde ir", () => {
  assert.equal(ids.size, items.length);
  assert.equal(new Set(items.map((i) => i.url)).size, items.length);
  assert.ok(items.every((i) => i.url.startsWith("/") && i.titulo && i.detalle && i.nota));
  assert.ok(items.every((i) => i.temas.every((t) => NECESIDADES.some((n) => n.clave === t))));
});

test("lo que se propone y lo que se destaca existe en producción", () => {
  for (const { clave } of SEGMENTOS) assert.ok(PARA_TI[clave].every((id) => ids.has(id)), clave);
  assert.ok(HERRAMIENTAS_A_LA_VISTA.every((id) => ids.has(id)));
  assert.ok(BASE.every((url) => items.some((i) => i.url === url)));
});

test("se encuentra sin tildes, en plural y por lo que la gente escribe", () => {
  assert.ok(salen("curriculo").includes("carrera-profesional"));
  assert.ok(salen("currículum").includes("/recursos/cv-con-ia"));
  assert.ok(salen("hojas de vida").includes("/recursos/cv-con-ia"));
  assert.ok(salen("reuniones").includes("reuniones"));
  assert.ok(salen("gastos").includes("ingresos-y-egresos"));
  assert.ok(salen("cotizaciones").includes("/comparador-proveedores"));
  assert.ok(salen("arriendo")[0] === "/arriendo-al-dia");
  assert.ok(salen("planos").includes("/recursos/leer-planos"));
  assert.ok(salen("telegram").includes("/recursos/asistente-telegram"));
  assert.deepEqual(salen("xilofono"), []);
  assert.deepEqual(palabrasDe("las hojas de mis clientes"), ["hoja", "client"]);
});

test("los filtros de tipo y necesidad se cruzan", () => {
  const herramientas = buscar(items, { tipo: "h" }).map((i) => items[i]);
  assert.ok(herramientas.length > 3 && herramientas.every((i) => i.tipo === "h"));
  const carrera = buscar(items, { tema: "carrera", tipo: "g" }).map((i) => items[i]);
  assert.ok(carrera.length && carrera.every((i) => i.tipo === "g" && i.temas.includes("carrera")));
});

test("lo más abierto usa la base hasta tener cinco con tres aperturas", () => {
  const urls = new Set(items.map((i) => i.url));
  assert.deepEqual(ordenarAperturas({}, urls), BASE);
  assert.deepEqual(ordenarAperturas({ "/ruta-web": 50 }, urls), BASE);
  const vivas = { web: 1, "/ruta-web": 9, "/ruta-claude": 8, "/arriendo-al-dia": 7, "/recursos/prompts": 6, "/camino/presentaciones": 5, "/camino/no-existe": 99 };
  assert.deepEqual(ordenarAperturas(vivas, urls),
    ["/ruta-web", "/ruta-claude", "/arriendo-al-dia", "/recursos/prompts", "/camino/presentaciones"]);
});

test("un paso cuenta para su camino y lo demás no cuenta", () => {
  assert.equal(recursoDe("/camino/presentaciones/paso-3"), "/camino/presentaciones");
  assert.equal(recursoDe("/ruta-claude"), "/ruta-claude");
  assert.equal(recursoDe("/recursos/prompts"), "/recursos/prompts");
  assert.equal(recursoDe("/propuesta-express"), "/propuesta-express");
  for (const p of ["/", "/recursos", "/propuesta-express/abc", "/comparador-proveedores/abc", "/v2/mi-cuenta"]) assert.equal(recursoDe(p), undefined, p);
});
