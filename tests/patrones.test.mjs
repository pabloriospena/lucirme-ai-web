// Panel de patrones (corte D): conteos por respuesta, cruce de tema e IA, avance del camino principal y tareas solo
// de quien aceptó la casilla, contra PGlite con todas las migraciones. Sin correos ni nombres en lo que devuelve.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { leerPatrones, tasa, MINIMO_PATRON } from "../src/lib/patrones.ts";
import { CAMINOS_VISIBLES } from "../src/data/caminos-con-ejemplos.ts";
import { esGratis } from "../src/data/caminos.ts";

const base = async () => {
  const pg = new PGlite();
  for (const f of readdirSync("db").filter((f) => f.endsWith(".sql")).sort()) {
    await pg.exec(readFileSync(`db/${f}`, "utf8").replace(/create extension[^;]*;/gi, ""));
  }
  const db = async (partes, ...valores) => (await pg.query(partes.reduce((t, p, i) => t + "$" + i + p), valores)).rows;
  let n = 0;
  const ruta = async (r) => {
    const id = (await db`insert into usuarios (clerk_user_id, email) values (${"u" + n}, ${"persona" + n++ + "@correo.co"}) returning id`)[0].id;
    await db`insert into rutas_personas (usuario_id, segmento, temas, ia, ritmo, caminos, tarea, autoriza_patrones)
             values (${id}, ${r.segmento ?? null}, ${r.temas ?? []}, ${r.ia ?? null}, ${r.ritmo ?? null}, ${r.caminos ?? []}, ${r.tarea ?? null}, ${r.autoriza ?? false})`;
    return id;
  };
  const aplicar = async (id, slug) => {
    await db`insert into contenidos (slug, tipo) values (${slug}, 'guia') on conflict do nothing`;
    await db`insert into progreso (usuario_id, contenido_slug, estado) values (${id}, ${slug}, 'aplicada')`;
  };
  return { db, ruta, aplicar };
};

test("sin rutas, el panel no tiene nada que mostrar", async () => {
  const { db } = await base();
  const p = await leerPatrones(db);
  assert.equal(p.rutas, 0);
  assert.equal(p.caminos.length, 0);
});

test("cuenta respuestas, cruza tema con IA y mide el camino principal", async () => {
  const { db, ruta, aplicar } = await base();
  const claude = CAMINOS_VISIBLES.find((c) => c.slug === "claude");
  const gratis = claude.pasos.filter((p) => esGratis(p) && !p.proximamente).map((p) => p.slug);
  const a = await ruta({ segmento: "empresa", temas: ["prompts", "presentar"], ia: "chatgpt", ritmo: "1h", caminos: ["claude", "presentaciones"], tarea: "Informe semanal", autoriza: true });
  const b = await ruta({ segmento: "empresa", temas: ["prompts"], ia: "gemini", ritmo: "15m", caminos: ["claude"], tarea: "No debería verse", autoriza: false });
  await ruta({ segmento: "negocio", temas: ["presentar"], ia: "chatgpt", caminos: ["presentaciones"] });
  for (const s of gratis) await aplicar(a, s);
  await aplicar(b, gratis[0]);
  const p = await leerPatrones(db);
  assert.equal(p.rutas, 3);
  assert.equal(p.porSegmento.find((x) => x.clave === "empresa").n, 2);
  assert.equal(p.porTema.find((x) => x.clave === "prompts").n, 2);
  assert.equal(p.porIa.find((x) => x.clave === "chatgpt").n, 2);
  assert.equal(p.temaPorIa.prompts.chatgpt, 1);
  assert.equal(p.temaPorIa.prompts.gemini, 1);
  assert.equal(p.temaPorIa.presentar.chatgpt, 2);
  const c = p.caminos.find((x) => x.slug === "claude");
  assert.deepEqual([c.conRuta, c.empezaron, c.terminaron], [2, 2, 1]);
  assert.deepEqual(p.tareas.map((t) => t.texto), ["Informe semanal"]);
  assert.ok(!JSON.stringify(p).includes("@correo.co"));
});

test("el porcentaje solo aparece con 30 o más personas", () => {
  assert.equal(tasa(5, MINIMO_PATRON - 1), undefined);
  assert.equal(tasa(15, 30), 50);
});
