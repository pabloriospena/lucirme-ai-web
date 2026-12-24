// Comparativo de cotizaciones con puntos: 1.250 con el mínimo de invitados, se puede repetir, un reenvío no gasta dos
// veces y devolverlo regresa los puntos. Contra PGlite con todas las migraciones.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { leerSaldo } from "../src/lib/puntos.ts";
import { canjearComparativo, devolverComparativo, leerCanjeComparativo } from "../src/lib/comparador-canje.ts";

const base = async () => {
  const pg = new PGlite();
  for (const f of readdirSync("db").filter((f) => f.endsWith(".sql")).sort()) {
    await pg.exec(readFileSync(`db/${f}`, "utf8").replace(/create extension[^;]*;/gi, ""));
  }
  const db = async (partes, ...valores) => (await pg.query(partes.reduce((t, p, i) => t + "$" + i + p), valores)).rows;
  let n = 0;
  const letras = (k) => { let t = ""; k += 27; while (k > 0) { t = String.fromCharCode(97 + (k % 26)) + t; k = Math.floor(k / 26); } return t; };
  const usuario = async (clerkUserId) => ({
    clerkUserId,
    id: (await db`insert into usuarios (clerk_user_id, email) values (${clerkUserId}, ${`${letras(n++)}@correo.co`}) returning id`)[0].id,
  });
  const invitar = async (aliado, cuantos) => {
    for (let i = 0; i < cuantos; i++) {
      const otro = await usuario(`${aliado.clerkUserId}_i${n}`);
      await db`update usuarios set created_at = now() - interval '20 days' where id = ${otro.id}`;
      await db`insert into referidos (aliado_id, referido_id, created_at) values (${aliado.id}, ${otro.id}, now() - interval '20 days')`;
      await db`insert into avance_eventos (usuario_id, clave, tipo, slug, dia, puntos, created_at) values (${otro.id}, 'paso:a', 'paso', 'a', current_date, 10, now() - interval '9 days')`;
      await db`insert into avance_eventos (usuario_id, clave, tipo, slug, dia, puntos, created_at) values (${otro.id}, 'prompt:1', 'prompt', null, current_date, 5, now() - interval '8 days')`;
    }
  };
  return { db, usuario, invitar };
};

test("cuesta 1.250 puntos, se puede repetir y un reenvío no gasta dos veces", async () => {
  const { db, usuario, invitar } = await base();
  const ana = await usuario("ana");
  await invitar(ana, 26);
  assert.deepEqual(await leerCanjeComparativo(db, ana), { total: 2600, alcanza: true, faltan: 0, vistos: 0 });
  const uno = await canjearComparativo(db, ana, 0);
  assert.equal(uno.resultado, "canjeado");
  assert.equal((await leerSaldo(db, "ana")).total, 1350);
  assert.equal((await canjearComparativo(db, ana, 0)).resultado, "ya-canjeado");
  assert.equal((await canjearComparativo(db, ana, 1)).resultado, "canjeado");
  assert.equal((await leerSaldo(db, "ana")).total, 100);
  assert.equal((await canjearComparativo(db, ana, 2)).resultado, "puntos-insuficientes");
  await devolverComparativo(db, ana.id, uno.numero);
  assert.equal((await leerSaldo(db, "ana")).total, 1350);
});

test("sin invitados suficientes no se canjea", async () => {
  const { db, usuario, invitar } = await base();
  const leo = await usuario("leo");
  await invitar(leo, 3);
  await db`insert into avance_eventos (usuario_id, clave, tipo, slug, dia, puntos) values (${leo.id}, 'prompt:apr', 'prompt', null, current_date, 2000)`;
  assert.equal((await canjearComparativo(db, leo, 0)).resultado, "puntos-insuficientes");
});
