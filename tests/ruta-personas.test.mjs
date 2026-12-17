// Pruebas de las seis reglas que arman la ruta de personas sin IA (Personas, corte A, 17 dic 2026).
import { test } from "node:test";
import assert from "node:assert/strict";
import { armarRuta, caminosDeRuta, leerRespuestas, parametros, siguienteDeRuta } from "../src/data/ruta-personas.ts";

const r = (o) => ({ temas: [], ...o });

test("regla 1 y 2: el primer tema da el camino principal y el segundo el segundo", () => {
  assert.deepEqual(caminosDeRuta(r({ temas: ["presentar", "imagenes"] })), ["presentaciones", "imagenes-y-videos"]);
  assert.deepEqual(caminosDeRuta(r({ temas: ["estudiar"], ia: "claude" })), ["informacion-y-sintesis", "claude"]);
  assert.deepEqual(caminosDeRuta(r({ temas: ["producto"], segmento: "producto" })), ["product-management", "evidencia"]);
});

test("regla 2: si los dos temas dan el mismo camino, entra el que sigue en la tabla", () => {
  assert.deepEqual(caminosDeRuta(r({ temas: ["estudiar", "prompts"], ia: "claude" })), ["informacion-y-sintesis", "claude"]);
  assert.deepEqual(caminosDeRuta(r({ temas: ["prompts", "estudiar"], ia: "claude" })).length, 2);
});

test("regla 3: segmento", () => {
  assert.deepEqual(caminosDeRuta(r({ temas: ["presentar", "imagenes"], segmento: "buscando" })), ["presentaciones", "carrera-profesional"]);
  assert.deepEqual(caminosDeRuta(r({ temas: ["presentar"], segmento: "negocio" })), ["presentaciones", "claude"]);
  assert.deepEqual(caminosDeRuta(r({ segmento: "buscando" })), ["claude", "carrera-profesional"]);
});

test("regla 6: sin respuestas, la ruta es Claude", () => {
  const ruta = armarRuta(r({}));
  assert.deepEqual(ruta.caminos.map((c) => c.slug), ["claude"]);
  assert.equal(ruta.generica, true);
  assert.equal(ruta.pasos[0].numero, 0);
});

test("regla 4 y 5: ritmo por semanas, solo gratis y el pago al final del tramo", () => {
  const corta = armarRuta(r({ temas: ["prompts"], ritmo: "15m" }));
  assert.ok(corta.semanas.every((s) => s.pasos.length === 1));
  assert.ok(corta.pasos.every((x) => x.paso.acceso !== "de-pago"));
  const larga = armarRuta(r({ temas: ["presentar", "imagenes"], ritmo: "2h" }));
  assert.equal(larga.semanas.length, 2);
  assert.ok(larga.semanas.every((s) => new Set(s.pasos.map((x) => x.camino.slug)).size === 1));
  const conPago = armarRuta(r({ temas: ["prompts"], ritmo: "2h" }));
  assert.equal(conPago.semanas[0].pagos.length, 1);
});

test("misma respuesta, misma ruta; la dirección no lleva la tarea", () => {
  const q = new URLSearchParams("s=negocio&t=presentar,raro&ia=gemini&r=1h&tarea=secreto");
  const a = leerRespuestas(q);
  assert.deepEqual(a, { segmento: "negocio", temas: ["presentar"], ia: "gemini", ritmo: "1h" });
  assert.equal(parametros(a), "s=negocio&t=presentar&ia=gemini&r=1h");
  assert.deepEqual(armarRuta(a).pasos.map((x) => x.paso.slug), armarRuta(leerRespuestas(new URLSearchParams(parametros(a)))).pasos.map((x) => x.paso.slug));
});

test("el siguiente paso es el primero sin aplicar de la ruta", () => {
  const ruta = armarRuta(r({ temas: ["prompts"], ritmo: "15m" }));
  const estados = { [ruta.pasos[0].paso.slug]: "aplicada" };
  const s = siguienteDeRuta(ruta, estados);
  assert.equal(s.indice, 1);
  assert.equal(s.semana, 2);
});

test("guardar, leer y borrar la ruta en la base (db/022)", async () => {
  const { PGlite } = await import("@electric-sql/pglite");
  const { readFileSync } = await import("node:fs");
  const D = await import("../src/lib/ruta-db.ts");
  const pg = new PGlite();
  await pg.exec("create table usuarios (id uuid primary key default gen_random_uuid(), clerk_user_id text unique, email text)");
  const migracion = readFileSync(new URL("../db/022_rutas_personas.sql", import.meta.url), "utf8");
  await pg.exec(migracion);
  await pg.exec(migracion); // se puede correr dos veces
  const db = async (partes, ...valores) => (await pg.query(partes.reduce((s, x, i) => s + "$" + i + x), valores)).rows;
  const [u] = await db`insert into usuarios (clerk_user_id, email) values ('user_1', 'a@b.co') returning id`;
  await D.guardarRuta(db, u.id, { segmento: "negocio", temas: ["presentar"], ia: "chatgpt", ritmo: "1h" }, "Las cotizaciones", false);
  let [f] = await db`select tarea, caminos, autoriza_patrones from rutas_personas`;
  assert.equal(f.tarea, null); // sin casilla no se guarda la tarea
  assert.deepEqual(f.caminos, ["presentaciones", "claude"]);
  await D.guardarRuta(db, u.id, { temas: ["carrera"] }, "Las cotizaciones", true);
  [f] = await db`select tarea, temas, segmento from rutas_personas`;
  assert.equal(f.tarea, "Las cotizaciones");
  assert.equal(f.segmento, null);
  assert.deepEqual(await D.leerRuta(db, "user_1"), { segmento: undefined, temas: ["carrera"], ia: undefined, ritmo: undefined });
  await D.borrarRuta(db, "user_1");
  assert.equal(await D.leerRuta(db, "user_1"), undefined);
});
