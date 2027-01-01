// Al Peso (625 puntos) y Premium Plus (1.875 puntos): un mes con el reparto de todo canje, sin gastar dos veces, sin
// perder días y cerrando el acceso si Pablo revoca los puntos. Contra PGlite con todas las migraciones.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { leerSaldo, minimoInvitacion } from "../src/lib/puntos.ts";
import { congelar, resolver } from "../src/lib/atipicos.ts";
import { leerPremium } from "../src/lib/premium.ts";
import { aplicarPagoPlus, leerPlus, tienePlus } from "../src/lib/premium-plus.ts";
import { canjearMesPlus, PUNTOS_MES_PLUS } from "../src/lib/premium-puntos.ts";
import { canjearMesAlPeso, PUNTOS_MES_ALPESO } from "../src/lib/alpeso/canje.ts";
import { estadoCuenta } from "../src/lib/autoservicio/resultados.ts";
import { hoyBogota, sumarDias, sumarMeses } from "../src/lib/pagos-teams.ts";

const HOY = hoyBogota();
const enUnMes = (desde) => sumarDias(sumarMeses(desde, 1), -1);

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
    const ids = [];
    for (let i = 0; i < cuantos; i++) {
      const otro = await usuario(`${aliado.clerkUserId}_i${n}`);
      await db`update usuarios set created_at = now() - interval '20 days' where id = ${otro.id}`;
      await db`insert into referidos (aliado_id, referido_id, created_at) values (${aliado.id}, ${otro.id}, now() - interval '20 days')`;
      await db`insert into avance_eventos (usuario_id, clave, tipo, slug, dia, puntos, created_at) values (${otro.id}, 'paso:a', 'paso', 'a', current_date, 10, now() - interval '9 days')`;
      await db`insert into avance_eventos (usuario_id, clave, tipo, slug, dia, puntos, created_at) values (${otro.id}, 'prompt:1', 'prompt', null, current_date, 5, now() - interval '8 days')`;
      ids.push(otro.id);
    }
    return ids;
  };
  return { db, usuario, invitar };
};

const revocarUno = async (db, u, id) => {
  await congelar(db, u.id, "invitacion", [id], "prueba");
  const [c] = await db`select id from puntos_congelados where usuario_id = ${u.id}`;
  return resolver(db, c.id, "revocar");
};

test("los precios en puntos y el mínimo de invitados", () => {
  assert.equal(PUNTOS_MES_ALPESO, 625);
  assert.equal(PUNTOS_MES_PLUS, 1875);
  assert.equal(minimoInvitacion(PUNTOS_MES_ALPESO) / 100, 2);
  assert.equal(minimoInvitacion(PUNTOS_MES_PLUS) / 100, 6);
});

test("un mes de Plus cuesta 1.875 puntos, abre Premium y las herramientas y no gasta dos veces", async () => {
  const { db, usuario, invitar } = await base();
  const ana = await usuario("ana");
  await invitar(ana, 19);
  const r = await canjearMesPlus(db, ana, HOY, 0);
  assert.equal(r.resultado, "canjeado");
  assert.equal((await leerSaldo(db, "ana")).total, 25);
  assert.equal((await leerPlus(db, ana.id, HOY)).pagadoHasta, enUnMes(HOY));
  assert.equal((await leerPremium(db, ana.id, HOY)).pagadoHasta, enUnMes(HOY));
  assert.equal(await tienePlus(db, ana.id), true);
  assert.equal((await canjearMesPlus(db, ana, HOY, 0)).resultado, "ya-canjeado");
  assert.equal((await leerSaldo(db, "ana")).total, 25);
});

test("sin los puntos no se canjea y no queda nada abierto", async () => {
  const { db, usuario, invitar } = await base();
  const leo = await usuario("leo");
  await invitar(leo, 18);
  assert.equal((await canjearMesPlus(db, leo, HOY, 0)).resultado, "puntos-insuficientes");
  assert.equal(await tienePlus(db, leo.id), false);
  assert.equal((await leerSaldo(db, "leo")).total, 1800);
});

test("quien ya pagó Premium y canjea Plus no pierde días", async () => {
  const { db, usuario, invitar } = await base();
  const sol = await usuario("sol");
  await invitar(sol, 19);
  const pagado = sumarMeses(HOY, 2);
  await db`insert into premium_personas (usuario_id, proveedor, pagado_hasta) values (${sol.id}, 'wompi', ${pagado}::date)`;
  assert.equal((await canjearMesPlus(db, sol, HOY, 0)).resultado, "canjeado");
  assert.equal((await leerPremium(db, sol.id, HOY)).pagadoHasta, enUnMes(sumarDias(pagado, 1)));
  assert.equal((await leerPlus(db, sol.id, HOY)).pagadoHasta, enUnMes(HOY));
});

test("un canje sobre un Plus pagado suma las herramientas al final, y revocarlo solo quita ese mes", async () => {
  const { db, usuario, invitar } = await base();
  const eva = await usuario("eva");
  const ids = await invitar(eva, 19);
  await aplicarPagoPlus(db, { id: "wompi:t1", usuarioId: eva.id, meses: 12, monto: 350000, referencia: "lpp" }, HOY);
  const antes = (await leerPlus(db, eva.id, HOY)).pagadoHasta;
  assert.equal((await canjearMesPlus(db, eva, HOY, 0)).resultado, "canjeado");
  assert.equal((await leerPlus(db, eva.id, HOY)).pagadoHasta, enUnMes(sumarDias(antes, 1)));
  assert.deepEqual((await revocarUno(db, eva, ids[0])).canjesRevocados, ["premium"]);
  const despues = (await leerPlus(db, eva.id, HOY)).pagadoHasta;
  assert.ok(despues >= sumarDias(antes, -3) && despues <= sumarDias(antes, 3), `${despues} vs ${antes}`);
});

test("si Pablo revoca los puntos de un Plus canjeado, las herramientas se cierran", async () => {
  const { db, usuario, invitar } = await base();
  const paz = await usuario("paz");
  const ids = await invitar(paz, 19);
  await canjearMesPlus(db, paz, HOY, 0);
  await revocarUno(db, paz, ids[0]);
  const [d] = await db`select hasta from derechos where usuario_id = ${paz.id} and contenido_slug = 'premium-plus'`;
  assert.ok(d.hasta < new Date(Date.now() + 8 * 86400000), String(d.hasta));
});

test("un mes de Al Peso cuesta 625 puntos, abre las alertas y no gasta si ya están abiertas", async () => {
  const { db, usuario, invitar } = await base();
  const ada = await usuario("ada");
  await invitar(ada, 7);
  assert.equal(await canjearMesAlPeso(db, ada, 0), "canjeado");
  assert.equal((await leerSaldo(db, "ada")).total, 75);
  const hasta = (await estadoCuenta(db, ada.id, "alpeso")).planHasta;
  assert.ok(hasta > new Date(Date.now() + 27 * 86400000) && hasta < new Date(Date.now() + 32 * 86400000), String(hasta));
  assert.equal(await canjearMesAlPeso(db, ada, 1), "ya-lo-tienes");
  assert.equal((await leerSaldo(db, "ada")).total, 75);
});

test("Al Peso: sin puntos no abre, y con Premium Plus no se gastan puntos", async () => {
  const { db, usuario, invitar } = await base();
  const bo = await usuario("bo");
  await invitar(bo, 6);
  assert.equal(await canjearMesAlPeso(db, bo, 0), "puntos-insuficientes");
  assert.equal((await estadoCuenta(db, bo.id, "alpeso")).planHasta, null);
  await invitar(bo, 2);
  await aplicarPagoPlus(db, { id: "wompi:t2", usuarioId: bo.id, meses: 1, monto: 35000, referencia: "lpp" }, HOY);
  assert.equal(await canjearMesAlPeso(db, bo, 0), "ya-lo-tienes");
  assert.equal((await leerSaldo(db, "bo")).total, 800);
});

test("si Pablo revoca los puntos de un mes de Al Peso, el mes se cierra", async () => {
  const { db, usuario, invitar } = await base();
  const ian = await usuario("ian");
  const ids = await invitar(ian, 7);
  await canjearMesAlPeso(db, ian, 0);
  await revocarUno(db, ian, ids[0]);
  assert.equal((await estadoCuenta(db, ian.id, "alpeso")).planHasta, null);
});
