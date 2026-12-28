// Las cinco mejoras de caminos (28 dic 2026): Prompt listo, Próxima cita, Compartir logro y Mi caja de prompts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { armarTexto, huecosDe, partirPrompt } from "../src/lib/prompt-listo.ts";
import * as C from "../src/lib/caja-prompts.ts";
import { archivoCita, diasCita, urlGoogle } from "../src/lib/proxima-cita.ts";
import { enlaceLogro, fechaLogro, fechaValida } from "../src/lib/logro.ts";

test("los huecos en mayúsculas se reconocen y las siglas no", () => {
  assert.deepEqual(huecosDe("Quiero escribir cómo hacemos TAREA. Sigue.").map((h) => h.clave), ["TAREA"]);
  assert.deepEqual(huecosDe("Usa NOMBRE DE TU HOJA DE CÁLCULO y explica.").map((h) => h.etiqueta), ["Nombre de tu hoja de cálculo"]);
  assert.deepEqual(huecosDe("Te subo los movimientos de MI NEGOCIO. Sin API ni HTML ni PDF ni CSV.").map((h) => h.nombre), ["MI NEGOCIO"]);
  const repetidos = huecosDe("Puedes hacer solo LISTA. Nunca hagas LISTA.");
  assert.deepEqual(repetidos.map((h) => h.clave), ["LISTA#1", "LISTA#2"]);
  assert.notEqual(repetidos[0].etiqueta, repetidos[1].etiqueta);
  assert.equal(huecosDe("Revisa la hoja. DATOS")[0].largo, true);
  assert.equal(huecosDe("Tengo que decidir DECISIÓN. Pregunta.")[0].largo, false);
});

test("armar el texto reemplaza lo escrito y deja lo vacío", () => {
  assert.equal(armarTexto("Vendo PRODUCTO a QUIÉN.", { PRODUCTO: " café " }), "Vendo café a QUIÉN.");
});

test("cada prompt de los caminos se puede partir y volver a armar igual, con identificador único", () => {
  const todos = C.promptsDeCaminos();
  assert.ok(todos.length >= 90, `hay ${todos.length}`);
  assert.equal(new Set(todos.map((p) => p.id)).size, todos.length);
  for (const p of todos) {
    assert.equal(partirPrompt(p.texto).map((t) => (t.hueco ? t.hueco.nombre : t.texto)).join(""), p.texto);
    const claves = huecosDe(p.texto).map((h) => h.clave);
    assert.equal(new Set(claves).size, claves.length, p.id);
    assert.match(p.url, /^\/(camino|ruta-web)\//);
  }
});

test("la caja guarda solo prompts y huecos que existen, por persona, y se borra con la cuenta", async () => {
  const pg = new PGlite();
  await pg.exec("create table usuarios (id uuid primary key default gen_random_uuid(), clerk_user_id text not null unique, email text not null)");
  await pg.exec(readFileSync(new URL("../db/044_caja_prompts.sql", import.meta.url), "utf8"));
  await pg.exec(readFileSync(new URL("../db/044_caja_prompts.sql", import.meta.url), "utf8")); // se puede correr dos veces
  const db = async (partes, ...valores) => (await pg.query(partes.reduce((s, x, i) => s + "$" + i + x), valores)).rows;
  const [u] = await db`insert into usuarios (clerk_user_id, email) values ('c1', 'ana@empresa.co') returning id`;
  assert.equal(await C.guardarEnCaja(db, u.id, "no-existe", { TAREA: "x" }), false);
  assert.equal(await C.guardarEnCaja(db, u.id, "au1-proceso", { OTRO: "x" }), false);
  assert.equal(await C.guardarEnCaja(db, u.id, "au1-proceso", { TAREA: "las cotizaciones", OTRO: "x" }), true);
  assert.equal(await C.guardarEnCaja(db, u.id, "au1-proceso", { TAREA: "el informe" }), true);
  const caja = await C.leerCaja(db, "c1");
  assert.equal(caja.length, 1);
  assert.deepEqual(caja[0].valores, { TAREA: "el informe" });
  assert.deepEqual(await C.leerCaja(db, "otra"), []);
  await C.quitarDeCaja(db, "otra", "au1-proceso");
  assert.equal((await C.leerCaja(db, "c1")).length, 1);
  await db`delete from usuarios where id = ${u.id}`;
  assert.equal((await db`select count(*)::int as n from caja_prompts`)[0].n, 0);
});

test("la próxima cita ofrece tres días distintos y arma el evento con la hora de la persona", () => {
  const lunes = new Date(2026, 11, 28); // lunes
  assert.deepEqual(diasCita(lunes).map((d) => d.fecha), ["2026-12-29", "2026-12-31", "2027-01-04"]);
  assert.equal(diasCita(lunes)[0].texto, "mañana");
  for (let i = 0; i < 7; i++) assert.equal(new Set(diasCita(new Date(2027, 0, 3 + i)).map((d) => d.fecha)).size, 3);
  const c = { titulo: "LuciRMe AI. Automatiza: paso 2", detalle: "Paso\nSigue aquí: https://lucirme.com/x", fecha: "2026-12-31", hora: "18:00" };
  assert.equal(new URL(urlGoogle(c)).searchParams.get("dates"), "20261231T180000/20261231T183000");
  assert.match(archivoCita(c), /DTSTART:20261231T180000\r\nDURATION:PT30M/);
});

test("el enlace del logro lleva fecha e invitación, y una fecha falsa se ignora", () => {
  const u = new URL(enlaceLogro("https://lucirme.com", "automatizar", "2026-12-28", "abc12345", "linkedin"));
  assert.equal(u.pathname, "/logro/automatizar");
  assert.equal(u.searchParams.get("ref"), "abc12345");
  assert.equal(fechaLogro("2026-12-28"), "28 de diciembre de 2026");
  assert.equal(fechaValida("2026-02-31"), undefined);
  assert.equal(fechaValida("<script>"), undefined);
});
