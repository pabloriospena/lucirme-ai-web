import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { CAMINOS_CON_LAB, LABS_CAMINO_PUBLICADOS, labCaminoVisible, siguienteLab, urlDelLab } from "../src/data/labs-camino.ts";
import { CAMINOS_NUEVOS_PUBLICADOS } from "../src/data/caminos-nuevos.ts";
import { fichaDe, guardarFicha, laboratoriosHechos, leerFicha, leerLabCamino } from "../src/lib/labs-camino.ts";
import { borrarDatosDeCuenta, exportarDatos } from "../src/lib/cuenta-datos.ts";

const base = async () => {
  const pg = new PGlite();
  for (const f of readdirSync("db").filter((f) => f.endsWith(".sql")).sort()) {
    await pg.exec(readFileSync(`db/${f}`, "utf8").replace(/create extension[^;]*;/gi, ""));
  }
  const db = async (partes, ...valores) => (await pg.query(partes.reduce((t, p, i) => t + "$" + i + p), valores)).rows;
  const usuario = async (c) => (await db`insert into usuarios (clerk_user_id, email) values (${c}, ${c + "@x.co"}) returning id`)[0].id;
  return { db, usuario };
};

test("hay un laboratorio por camino, 63, y en producción están los 63 encendidos", () => {
  assert.equal(CAMINOS_CON_LAB.length, 63);
  assert.equal(new Set(CAMINOS_CON_LAB).size, 63);
  for (const c of CAMINOS_NUEVOS_PUBLICADOS) assert.ok(CAMINOS_CON_LAB.includes(c), c);
  assert.deepEqual(LABS_CAMINO_PUBLICADOS, CAMINOS_CON_LAB);
  assert.equal(labCaminoVisible("presentaciones"), true);
  assert.equal(labCaminoVisible("no-existe"), false);
  assert.equal(siguienteLab("que-la-ia-te-recomiende"), "cotizaciones-en-minutos");
  assert.equal(siguienteLab("induccion"), "presentaciones");
  assert.equal(labCaminoVisible("induccion"), true);
  assert.equal(urlDelLab("web"), "/laboratorios/camino/web");
});

test("el texto sale de la base y la ficha se guarda una vez por camino", async () => {
  const { db, usuario } = await base();
  const uid = await usuario("u1");
  assert.equal(await leerLabCamino(db, "web"), undefined);
  await db`insert into contenido_pago (slug, titulo, secciones, publicado) values ('lab-web', 'Prueba', ${JSON.stringify([{ titulo: "Prueba" }])}::jsonb, true)`;
  assert.equal((await leerLabCamino(db, "web")).titulo, "Prueba");

  assert.equal(leerFicha({ hice: "   ", otro: "x" }), null);
  const ficha = leerFicha({ hice: " Probé " + "x".repeat(3000), comprobe: 4 });
  assert.equal(ficha.hice.length, 2000);
  assert.equal(ficha.comprobe, "");

  await guardarFicha(db, uid, "web", "Prueba", ficha);
  await guardarFicha(db, uid, "web", "Prueba", leerFicha({ hice: "Otra" }));
  await guardarFicha(db, uid, "claude", "Contexto", leerFicha({ hice: "Listo" }));
  assert.equal((await fichaDe(db, uid, "web")).hice, "Otra");
  assert.equal(await laboratoriosHechos(db, uid), 2);

  // La ficha sale en la descarga de datos y se borra con la cuenta, como los demás resultados.
  assert.equal((await exportarDatos(db, "u1", [])).laboratorios.length, 2);
  await borrarDatosDeCuenta(db, "u1");
  assert.equal((await db`select count(*)::int as n from laboratorio_resultados`)[0].n, 0);
});
