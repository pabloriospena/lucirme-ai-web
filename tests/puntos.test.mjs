import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { canjear, cotizar, costoDe, faltan, leerSaldo, misCanjes, repartir } from "../src/lib/puntos.ts";

const base = async ({ conCanjes = true } = {}) => {
  const pg = new PGlite();
  for (const f of readdirSync("db").filter((f) => f.endsWith(".sql")).sort()) {
    if (!conCanjes && (f === "013_puntos.sql" || f === "014_pago_parcial.sql")) continue;
    // PGlite no trae pgcrypto y gen_random_uuid ya viene incluido.
    await pg.exec(readFileSync(`db/${f}`, "utf8").replace(/create extension[^;]*;/gi, ""));
  }
  const db = async (partes, ...valores) => (await pg.query(partes.reduce((t, p, i) => t + "$" + i + p), valores)).rows;
  const usuario = async (clerkUserId) => ({
    clerkUserId,
    id: (await db`insert into usuarios (clerk_user_id, email) values (${clerkUserId}, ${clerkUserId + "@x.co"}) returning id`)[0].id,
  });
  const invitar = async (aliado, n) => {
    for (let i = 0; i < n; i++) {
      const otro = await usuario(`${aliado.clerkUserId}_inv${i}`);
      await db`insert into referidos (aliado_id, referido_id) values (${aliado.id}, ${otro.id})`;
    }
  };
  const aprender = (u, puntos, clave = "camino:a") =>
    db`insert into avance_eventos (usuario_id, clave, tipo, slug, dia, puntos) values (${u.id}, ${clave}, 'camino', 'a', current_date, ${puntos})`;
  await db`insert into contenido_pago (slug, titulo, secciones, publicado) values ('atajos-ia', 'Atajos de IA', '[]', true), ('atajos-visuales', 'Atajos visuales', '[]', true)`;
  return { db, usuario, invitar, aprender };
};

test("los precios de Reglas dan los puntos de Reglas", () => {
  assert.deepEqual(cotizar(5), { puntos: 500, pagaUsd: 0 });
  assert.deepEqual(cotizar(8), { puntos: 560, pagaUsd: 2.4 });
  assert.deepEqual(cotizar(17), { puntos: 740, pagaUsd: 9.6 });
  assert.deepEqual(cotizar(35), { puntos: 1100, pagaUsd: 24 });
  assert.equal(costoDe("atajos-ia"), 500);
  assert.equal(costoDe("bot-presentaciones"), undefined, "necesita pago parcial");
});

test("lo aprendido cubre máximo el 20 % de un canje", () => {
  assert.deepEqual(repartir(500, { invitacion: 400, aprendizaje: 900 }), { invitacion: 400, aprendizaje: 100 });
  assert.equal(repartir(500, { invitacion: 399, aprendizaje: 900 }), null);
  assert.equal(faltan(500, { invitacion: 200, aprendizaje: 30 }), 270);
});

test("canjear gasta los puntos por origen y abre el acceso", async () => {
  const { db, usuario, invitar, aprender } = await base();
  const a = await usuario("ana");
  await invitar(a, 5);
  await aprender(a, 150);
  assert.equal((await leerSaldo(db, "ana")).total, 650);
  assert.equal(await canjear(db, a, "atajos-ia"), "canjeado");
  assert.deepEqual(await leerSaldo(db, "ana"), { invitados: 5, invitacion: 100, aprendizaje: 50, total: 150 });
  assert.equal((await db`select 1 from derechos where usuario_id = ${a.id} and contenido_slug = 'atajos-ia'`).length, 1);
  assert.deepEqual(await misCanjes(db, "ana"), [{ slug: "atajos-ia", titulo: "Atajos de IA" }]);
  assert.equal(await canjear(db, a, "atajos-ia"), "ya-lo-tienes");
  assert.equal(await canjear(db, a, "atajos-visuales"), "puntos-insuficientes");
});

test("dos canjes a la vez no gastan dos veces", async () => {
  const { db, usuario, invitar } = await base();
  const a = await usuario("ana");
  await invitar(a, 5);
  const r = await Promise.all([canjear(db, a, "atajos-ia"), canjear(db, a, "atajos-visuales")]);
  assert.equal(r.filter((x) => x === "canjeado").length, 1, r.join(","));
  assert.equal((await db`select 1 from derechos where usuario_id = ${a.id}`).length, 1);
});

test("no cobra puntos por contenido sin publicar", async () => {
  const { db, usuario, invitar } = await base();
  const a = await usuario("ana");
  await invitar(a, 5);
  assert.equal(await canjear(db, a, "ruta-claude-tramo-pago"), "sin-contenido");
  await db`update contenido_pago set publicado = false where slug = 'atajos-ia'`;
  assert.equal(await canjear(db, a, "atajos-ia"), "sin-contenido");
  assert.equal((await leerSaldo(db, "ana")).total, 500);
});

test("sin la tabla de canjes el saldo se sigue leyendo", async () => {
  const { db, usuario, invitar } = await base({ conCanjes: false });
  const a = await usuario("ana");
  await invitar(a, 1);
  assert.equal((await leerSaldo(db, "ana")).total, 100);
  assert.deepEqual(await misCanjes(db, "ana"), []);
});

// ---- Pago parcial ----
import { aplicarEvento } from "../src/lib/pagos/accesos.ts";
import { parcialDe, reservar, reservado } from "../src/lib/puntos.ts";

const BOT = { slug: "bot-presentaciones", tipo: "herramienta" };
const aviso = (u, referencia, monto, tipo = "aprobada") => ({ tipo, email: `${u.clerkUserId}@x.co`, transaccion: referencia + "tx", productoId: BOT.slug, referencia, montoCentavos: monto });

test("el bot de 8 USD cuesta 560 puntos y 2,40 USD", () => {
  const p = parcialDe("bot-presentaciones");
  assert.equal(p.puntos, 560);
  assert.equal(p.pagaUsd, 2.4);
  assert.equal(parcialDe("atajos-ia"), undefined, "ese se paga completo con puntos");
});

test("pago parcial: reserva, pago aprobado y los puntos se gastan una sola vez", async () => {
  const { db, usuario, invitar, aprender } = await base();
  const a = await usuario("ana");
  await invitar(a, 6);
  await aprender(a, 200);
  assert.ok(await reservar(db, a, BOT.slug, "lrm_bot-presentaciones_aa", 900000));
  assert.equal((await reservado(db, "ana")).invitacion + (await reservado(db, "ana")).aprendizaje, 560);
  // Con los puntos apartados no se puede gastar lo mismo en otro canje.
  assert.equal(await canjear(db, a, "atajos-ia"), "puntos-insuficientes");
  assert.equal(await aplicarEvento(db, "wompi", aviso(a, "lrm_bot-presentaciones_aa", 900000), BOT), "desbloqueado");
  assert.deepEqual(await leerSaldo(db, "ana"), { invitados: 6, invitacion: 600 - 448, aprendizaje: 200 - 112, total: 240 });
  await aplicarEvento(db, "wompi", aviso(a, "lrm_bot-presentaciones_aa", 900000), BOT);
  assert.equal((await leerSaldo(db, "ana")).total, 240, "repetir el aviso no gasta de nuevo");
  assert.equal((await db`select 1 from derechos where usuario_id = ${a.id} and contenido_slug = ${BOT.slug}`).length, 1);
});

test("pago parcial: si se pagó otro monto no abre nada ni gasta puntos", async () => {
  const { db, usuario, invitar } = await base();
  const a = await usuario("ana");
  await invitar(a, 6);
  await reservar(db, a, BOT.slug, "lrm_bot-presentaciones_bb", 900000);
  assert.equal(await aplicarEvento(db, "wompi", aviso(a, "lrm_bot-presentaciones_bb", 100), BOT), "monto-distinto");
  assert.equal((await db`select 1 from derechos where usuario_id = ${a.id}`).length, 0);
  assert.equal((await leerSaldo(db, "ana")).total, 600);
});

test("pago parcial: una devolución regresa los puntos", async () => {
  const { db, usuario, invitar } = await base();
  const a = await usuario("ana");
  await invitar(a, 6);
  await reservar(db, a, BOT.slug, "lrm_bot-presentaciones_cc", 900000);
  await aplicarEvento(db, "wompi", aviso(a, "lrm_bot-presentaciones_cc", 900000), BOT);
  assert.equal((await leerSaldo(db, "ana")).total, 40);
  await aplicarEvento(db, "wompi", aviso(a, "lrm_bot-presentaciones_cc", 900000, "revertida"), BOT);
  assert.equal((await leerSaldo(db, "ana")).total, 600);
});

test("pago parcial: sin puntos suficientes no se reserva, y reintentar no cuenta doble", async () => {
  const { db, usuario, invitar } = await base();
  const a = await usuario("ana");
  await invitar(a, 5);
  assert.equal(await reservar(db, a, BOT.slug, "lrm_bot-presentaciones_dd", 900000), null);
  await invitar(a, 0);
  const b = await usuario("beto");
  await invitar(b, 6);
  assert.ok(await reservar(db, b, BOT.slug, "lrm_bot-presentaciones_e1", 900000));
  assert.ok(await reservar(db, b, BOT.slug, "lrm_bot-presentaciones_e2", 900000), "el reintento cambia la reserva");
  assert.equal((await db`select count(*)::int as n from canje_reservas where usuario_id = ${b.id}`)[0].n, 1);
});
