// Premium con puntos: canjear un mes por 1.200 puntos con el reparto 20/20/60, un envío repetido que no gasta dos veces,
// el mes sumado al final de un periodo pagado, el bloqueo con Polar activa y la revocación cuando Pablo revoca puntos ya
// gastados. Contra PGlite con todas las migraciones. El mes por 16 invitados se quitó el 20 dic 2026.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { leerSaldo } from "../src/lib/puntos.ts";
import { congelar, resolver } from "../src/lib/atipicos.ts";
import { leerPremium } from "../src/lib/premium.ts";
import * as premiumPuntos from "../src/lib/premium-puntos.ts";
const { canjearMesPremium, leerPuntosPremium } = premiumPuntos;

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

test("con 1.200 puntos y 720 de invitar se canjea; con 700 de invitar no, y dice cuántos faltan", async () => {
  const { db, usuario, invitar, aprender } = await base();
  const isa = await usuario("isa");
  await invitar(isa, 8); // 800 de invitar
  await aprender(isa, 400); // cubre 240, el 20 %
  // 800 + 240 = 1.040: faltan 160 de invitar.
  let p = await leerPuntosPremium(db, isa, HOY);
  assert.equal(p.alcanza, false);
  assert.equal(p.faltan, 160);
  assert.equal((await canjearMesPremium(db, isa, HOY, p.canjes)).resultado, "puntos-insuficientes");
  const uri = await usuario("uri");
  await invitar(uri, 7); // 700 de invitar: con aprender y redes al tope (480) da 1.180
  await aprender(uri, 2000);
  p = await leerPuntosPremium(db, uri, HOY);
  assert.equal(p.alcanza, false);
  assert.equal(p.faltan, 260);
  const fer = await usuario("fer");
  await invitar(fer, 10); // 1.000 de invitar y 200 de aprender: más del 60 % de invitar
  await aprender(fer, 200);
  p = await leerPuntosPremium(db, fer, HOY);
  assert.equal(p.alcanza, true);
  const r = await canjearMesPremium(db, fer, HOY, p.canjes);
  assert.equal(r.resultado, "canjeado");
  assert.ok(r.reparto.invitacion >= 720);
  assert.equal(r.reparto.invitacion + r.reparto.aprendizaje + r.reparto.redes, 1200);
  assert.equal((await leerPremium(db, fer.id, HOY)).estado, "activa");
});

test("canjear dos veces seguidas con el mismo formulario no descuenta dos veces", async () => {
  const { db, usuario, invitar } = await base();
  const ruy = await usuario("ruy");
  await invitar(ruy, 24); // alcanza para dos meses
  const { canjes } = await leerPuntosPremium(db, ruy, HOY);
  assert.equal(canjes, 0);
  const [a, b] = await Promise.all([canjearMesPremium(db, ruy, HOY, canjes), canjearMesPremium(db, ruy, HOY, canjes)]);
  assert.deepEqual([a.resultado, b.resultado].sort(), ["canjeado", "ya-canjeado"]);
  assert.equal((await canjearMesPremium(db, ruy, HOY, canjes)).resultado, "ya-canjeado");
  assert.equal((await leerSaldo(db, "ruy")).invitacion, 1200);
  assert.equal((await leerPremium(db, ruy.id, HOY)).pagadoHasta, "2027-01-16");
  // Con la página vuelta a cargar, un segundo mes sí se puede canjear.
  const despues = await leerPuntosPremium(db, ruy, HOY);
  assert.equal(despues.canjes, 1);
  assert.equal((await canjearMesPremium(db, ruy, HOY, despues.canjes)).hasta, "2027-02-16");
});

test("con un periodo pagado con Wompi, el mes canjeado se suma al final", async () => {
  const { db, usuario, invitar } = await base();
  const tea = await usuario("tea");
  await invitar(tea, 12);
  await db`insert into premium_personas (usuario_id, proveedor, pagado_hasta) values (${tea.id}, 'wompi', '2027-03-10')`;
  const r = await canjearMesPremium(db, tea, HOY, 0);
  assert.equal(r.resultado, "canjeado");
  assert.equal(r.hasta, "2027-04-10");
  assert.equal((await leerPremium(db, tea.id, HOY)).pagadoHasta, "2027-04-10");
});

test("con Polar activa no se canjea", async () => {
  const { db, usuario, invitar } = await base();
  const sol = await usuario("sol");
  await invitar(sol, 16);
  await db`insert into premium_personas (usuario_id, proveedor, pagado_hasta) values (${sol.id}, 'polar', '2027-01-05')`;
  assert.equal((await canjearMesPremium(db, sol, HOY)).resultado, "con-polar");
  assert.equal((await leerPuntosPremium(db, sol, HOY)).conPolar, true);
});

test("ya no existe el mes por 16 invitados", () => {
  assert.equal(premiumPuntos.reclamarMesGratis, undefined);
  assert.equal(premiumPuntos.INVITADOS_MES_GRATIS, undefined);
  assert.equal(readFileSync("src/pages/premium.astro", "utf8").includes("16 personas"), false);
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
