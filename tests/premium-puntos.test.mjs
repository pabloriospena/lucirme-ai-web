// Premium con puntos: canjear un mes por 1.200 puntos con el reparto 20/20/60, el mes gratis por 16 invitados en el mes,
// el bloqueo con Polar activa y la revocación cuando Pablo revoca puntos ya gastados. Contra PGlite con todas las migraciones.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { leerSaldo } from "../src/lib/puntos.ts";
import { congelar, resolver } from "../src/lib/atipicos.ts";
import { leerPremium } from "../src/lib/premium.ts";
import { canjearMesPremium, invitadosDelMes, leerPuntosPremium, reclamarMesGratis } from "../src/lib/premium-puntos.ts";

const HOY = "2026-12-17";

const base = async () => {
  const pg = new PGlite();
  for (const f of readdirSync("db").filter((f) => f.endsWith(".sql")).sort()) {
    await pg.exec(readFileSync(`db/${f}`, "utf8").replace(/create extension[^;]*;/gi, ""));
  }
  await pg.exec(readFileSync("db/024_premium_puntos.sql", "utf8")); // se puede correr dos veces
  const db = async (partes, ...valores) => (await pg.query(partes.reduce((t, p, i) => t + "$" + i + p), valores)).rows;
  let n = 0;
  // Correos con letras distintas: el detector congela invitados con el mismo patrón de correo.
  const letras = (k) => { let t = ""; k += 27; while (k > 0) { t = String.fromCharCode(97 + (k % 26)) + t; k = Math.floor(k / 26); } return t; };
  const usuario = async (clerkUserId) => ({
    clerkUserId,
    id: (await db`insert into usuarios (clerk_user_id, email) values (${clerkUserId}, ${`${letras(n++)}@correo.co`}) returning id`)[0].id,
  });
  // Invitados con cuenta de hace 20 días, activos, con su primer paso en la fecha dada (por defecto hace 9 días).
  const invitar = async (aliado, cuantos, paso = "2026-12-08T15:00:00Z") => {
    const ids = [];
    for (let i = 0; i < cuantos; i++) {
      const otro = await usuario(`${aliado.clerkUserId}_i${n}`);
      await db`update usuarios set created_at = now() - interval '20 days' where id = ${otro.id}`;
      await db`insert into referidos (aliado_id, referido_id, created_at) values (${aliado.id}, ${otro.id}, now() - interval '20 days')`;
      await db`insert into avance_eventos (usuario_id, clave, tipo, slug, dia, puntos, created_at) values (${otro.id}, 'paso:a', 'paso', 'a', current_date, 10, ${paso}::timestamptz)`;
      await db`insert into avance_eventos (usuario_id, clave, tipo, slug, dia, puntos, created_at) values (${otro.id}, 'prompt:1', 'prompt', null, current_date, 5, ${paso}::timestamptz + interval '1 day')`;
      ids.push(otro.id);
    }
    return ids;
  };
  const aprender = (u, puntos) => db`insert into avance_eventos (usuario_id, clave, tipo, slug, dia, puntos) values (${u.id}, ${"prompt:apr" + puntos}, 'prompt', null, current_date, ${puntos})`;
  return { db, usuario, invitar, aprender };
};

test("canjear un mes cuesta 1.200 puntos con el reparto 20/20/60 y suma un mes por adelantado", async () => {
  const { db, usuario, invitar, aprender } = await base();
  const ana = await usuario("ana");
  await invitar(ana, 12);
  await aprender(ana, 400);
  let p = await leerPuntosPremium(db, ana, HOY);
  assert.equal(p.alcanza, true);
  const r = await canjearMesPremium(db, ana, HOY);
  assert.equal(r.resultado, "canjeado");
  assert.equal(r.hasta, "2027-01-16");
  const s = await leerSaldo(db, "ana");
  // 240 de aprender (el 20 %) y 960 de invitar: quedan 160 por aprender y 240 por invitar.
  assert.deepEqual([s.aprendizaje, s.invitacion], [160, 240]);
  const mio = await leerPremium(db, ana.id, HOY);
  assert.equal(mio.proveedor, "puntos");
  assert.equal(mio.estado, "activa");
  assert.equal(mio.pagos[0].proveedor, "puntos");
  p = await leerPuntosPremium(db, ana, HOY);
  assert.equal(p.alcanza, false);
  assert.equal((await canjearMesPremium(db, ana, HOY)).resultado, "puntos-insuficientes");
  const abiertos = (await db`select count(*)::int as n from derechos where usuario_id = ${ana.id} and origen = 'suscripcion'`)[0].n;
  assert.ok(abiertos > 0);
});

test("sin el 60 % de invitar no se canjea aunque el total pase de 1.200", async () => {
  const { db, usuario, invitar, aprender } = await base();
  const leo = await usuario("leo");
  await invitar(leo, 6);
  await aprender(leo, 900);
  assert.equal((await canjearMesPremium(db, leo, HOY)).resultado, "puntos-insuficientes");
  const p = await leerPuntosPremium(db, leo, HOY);
  assert.equal(p.faltan, 360);
});

test("un segundo mes se suma al final del primero", async () => {
  const { db, usuario, invitar } = await base();
  const eva = await usuario("eva");
  await invitar(eva, 24);
  assert.equal((await canjearMesPremium(db, eva, HOY)).hasta, "2027-01-16");
  assert.equal((await canjearMesPremium(db, eva, HOY)).hasta, "2027-02-16");
  assert.equal((await leerSaldo(db, "eva")).invitacion, 0);
});

test("con Polar activa no se canjea ni se pide el mes gratis", async () => {
  const { db, usuario, invitar } = await base();
  const sol = await usuario("sol");
  await invitar(sol, 16);
  await db`insert into premium_personas (usuario_id, proveedor, pagado_hasta) values (${sol.id}, 'polar', '2027-01-05')`;
  assert.equal((await canjearMesPremium(db, sol, HOY)).resultado, "con-polar");
  assert.equal((await reclamarMesGratis(db, sol, HOY)).resultado, "con-polar");
  assert.equal((await leerPuntosPremium(db, sol, HOY)).conPolar, true);
});

test("16 invitados con su primer paso en el mes dan ese mes por 1.200 puntos de invitar, una vez", async () => {
  const { db, usuario, invitar } = await base();
  const mar = await usuario("mar");
  await invitar(mar, 4, "2026-11-20T15:00:00Z"); // de noviembre: no cuentan para diciembre
  await invitar(mar, 15);
  assert.equal(await invitadosDelMes(db, mar.id, "2026-12"), 15);
  assert.equal((await reclamarMesGratis(db, mar, HOY)).resultado, "faltan-invitados");
  // El primer paso del 1 de diciembre a las 2 a. m. hora de Bogotá cuenta para diciembre aunque en UTC sea 1 dic 7 a. m.
  await invitar(mar, 1, "2026-12-01T07:00:00Z");
  const p = await leerPuntosPremium(db, mar, HOY);
  assert.equal(p.invitadosMes, 16);
  const antes = await leerSaldo(db, "mar");
  const r = await reclamarMesGratis(db, mar, HOY);
  assert.equal(r.resultado, "reclamado");
  assert.equal(r.hasta, "2027-01-16");
  const despues = await leerSaldo(db, "mar");
  assert.equal(despues.invitacion, antes.invitacion - 1200);
  assert.equal(despues.aprendizaje, antes.aprendizaje);
  assert.equal((await reclamarMesGratis(db, mar, HOY)).resultado, "ya-reclamado");
  assert.equal((await leerPuntosPremium(db, mar, HOY)).mesGratisReclamado, true);
  assert.equal((await leerPremium(db, mar.id, HOY)).pagos[0].proveedor, "invitados");
});

test("los invitados congelados no cuentan para el mes gratis", async () => {
  const { db, usuario, invitar } = await base();
  const rio = await usuario("rio");
  const ids = await invitar(rio, 16);
  await congelar(db, rio.id, "invitacion", [ids[0]], "prueba");
  assert.equal(await invitadosDelMes(db, rio.id, "2026-12"), 15);
  assert.equal((await reclamarMesGratis(db, rio, HOY)).resultado, "faltan-invitados");
});

test("si Pablo revoca invitados de un mes ya canjeado, el mes se quita y el acceso se acorta", async () => {
  const { db, usuario, invitar } = await base();
  const paz = await usuario("paz");
  const ids = await invitar(paz, 12);
  await canjearMesPremium(db, paz, HOY);
  await congelar(db, paz.id, "invitacion", [ids[0]], "prueba");
  const [c] = await db`select id from puntos_congelados where usuario_id = ${paz.id}`;
  const r = await resolver(db, c.id, "revocar");
  assert.deepEqual(r.canjesRevocados, ["premium"]);
  const mio = await leerPremium(db, paz.id, HOY);
  assert.equal(mio.pagadoHasta, "2026-12-16");
  assert.ok((await leerSaldo(db, "paz")).invitacion >= 0);
  const [d] = await db`select to_char(max(hasta) at time zone 'America/Bogota', 'YYYY-MM-DD') as h from derechos where usuario_id = ${paz.id} and origen = 'suscripcion'`;
  assert.equal(d.h, "2026-12-24");
});
