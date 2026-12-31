import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { canjear, canjeDisponible, costoDe, faltan, leerSaldo, misCanjes, puntosDe, repartir } from "../src/lib/puntos.ts";
import { congelar, patronDeCorreo, pendientes, resolver, revisarInvitaciones, revisarRedes } from "../src/lib/atipicos.ts";
import { registrarPuntosRedes } from "../src/lib/puntos-redes.ts";

const NOMBRES = ["luz", "mar", "sol", "rio", "paz", "sal", "uva", "fe", "ala", "oso", "gato", "lima", "nube", "pino", "roca", "vela", "yuca", "zorro"];

const base = async ({ migraciones = true } = {}) => {
  const pg = new PGlite();
  for (const f of readdirSync("db").filter((f) => f.endsWith(".sql")).sort()) {
    if (!migraciones && f >= "013") continue;
    // PGlite no trae pgcrypto y gen_random_uuid ya viene incluido.
    await pg.exec(readFileSync(`db/${f}`, "utf8").replace(/create extension[^;]*;/gi, ""));
  }
  const db = async (partes, ...valores) => (await pg.query(partes.reduce((t, p, i) => t + "$" + i + p), valores)).rows;
  const usuario = async (clerkUserId, correo = clerkUserId + "@x.co") => ({
    clerkUserId,
    id: (await db`insert into usuarios (clerk_user_id, email) values (${clerkUserId}, ${correo}) returning id`)[0].id,
  });
  // Por defecto la persona invitada creó su cuenta hace 10 días, hizo su primer paso hace 9 y siguió activa.
  const invitar = async (aliado, n, { diasCuenta = 10, diasPaso = 9, eventos = 2, sinPaso = false, desde = 0, correo } = {}) => {
    const ids = [];
    for (let i = 0; i < n; i++) {
      const nombre = NOMBRES[(desde + i) % NOMBRES.length] + aliado.clerkUserId;
      const otro = await usuario(`${aliado.clerkUserId}_inv${desde + i}`, correo ? correo(i) : `${nombre}@x.co`);
      await db`update usuarios set created_at = now() - make_interval(days => ${diasCuenta}) where id = ${otro.id}`;
      await db`insert into referidos (aliado_id, referido_id, created_at) values (${aliado.id}, ${otro.id}, now() - make_interval(days => ${diasCuenta}))`;
      if (!sinPaso) {
        await db`insert into avance_eventos (usuario_id, clave, tipo, slug, dia, puntos, created_at)
                 values (${otro.id}, 'paso:a', 'paso', 'a', current_date, 10, now() - make_interval(days => ${diasPaso}))`;
        for (let e = 1; e < eventos; e++) {
          await db`insert into avance_eventos (usuario_id, clave, tipo, slug, dia, puntos, created_at)
                   values (${otro.id}, ${"prompt:" + e}, 'prompt', null, current_date, 5, now() - make_interval(days => ${diasPaso - 1}))`;
        }
      }
      ids.push(otro.id);
    }
    return ids;
  };
  const aprender = (u, puntos, clave = "camino:a") =>
    db`insert into avance_eventos (usuario_id, clave, tipo, slug, dia, puntos) values (${u.id}, ${clave}, 'camino', 'a', current_date, ${puntos})`;
  const redes = (u, accion, extra = {}) =>
    db`insert into puntos_redes (usuario_id, accion, puntos, huella, referencia) values (${u.id}, ${accion}, ${accion === "comentar-codigo" ? 10 : 20}, ${extra.huella ?? null}, ${extra.referencia ?? null}) returning id`;
  await db`insert into contenido_pago (slug, titulo, secciones, publicado) values ('atajos-ia', 'Atajos de IA', '[]', true), ('atajos-visuales', 'Atajos visuales', '[]', true)`;
  return { db, usuario, invitar, aprender, redes };
};

test("los precios de Reglas dan los puntos de Reglas, a precio completo", () => {
  assert.equal(puntosDe(5), 500);
  assert.equal(costoDe("atajos-ia"), 500);
  assert.equal(costoDe("ruta-claude-tramo-pago"), 500);
  assert.equal(costoDe("bot-presentaciones"), 500);
  assert.equal(costoDe("ebook-pm"), 1700);
  assert.equal(costoDe("curso-presentaciones"), 3500);
  assert.equal(costoDe("ruta-product-paso-0"), undefined, "no está entre los canjeables de Reglas");
  assert.equal(costoDe("kit-evidencia"), 500);
});

test("en producción el canje solo está encendido para lo que está a la venta", () => {
  const antes = process.env.VERCEL_ENV;
  process.env.VERCEL_ENV = "production";
  try {
    assert.equal(canjeDisponible("ruta-claude-tramo-pago"), true);
    assert.equal(canjeDisponible("kit-evidencia"), true);
    assert.equal(canjeDisponible("atajos-ia"), true, "a la venta desde el 23 dic 2026");
    assert.equal(canjeDisponible("atajos-visuales"), true);
    assert.equal(canjeDisponible("plan-carrera-8-semanas"), true, "a la venta desde el 23 dic 2026");
    assert.equal(canjeDisponible("proyectos-listos"), false, "solo en Premium, no se canjea");
    assert.equal(canjeDisponible("cifras-con-ia"), false);
    assert.equal(canjeDisponible("curso-presentaciones"), false);
  } finally {
    if (antes === undefined) delete process.env.VERCEL_ENV; else process.env.VERCEL_ENV = antes;
  }
});

test("cada canje: aprender máximo 20 %, redes máximo 20 %, invitados al menos 60 %", () => {
  assert.deepEqual(repartir(500, { invitacion: 400, aprendizaje: 900, redes: 900 }), { invitacion: 300, pruebas: 0, aprendizaje: 100, redes: 100 });
  assert.deepEqual(repartir(500, { invitacion: 300, aprendizaje: 30, redes: 0 }), null);
  assert.deepEqual(repartir(500, { invitacion: 450, aprendizaje: 30, redes: 20 }), { invitacion: 450, pruebas: 0, aprendizaje: 30, redes: 20 });
  assert.equal(faltan(500, { invitacion: 200, aprendizaje: 30, redes: 20 }), 250);
  const r = repartir(1700, { invitacion: 5000, aprendizaje: 5000, redes: 5000 });
  assert.ok(r.invitacion / 1700 >= 0.6);
});

test("una invitación cuenta cuando la persona hizo su primer paso", async () => {
  const { db, usuario, invitar } = await base();
  const a = await usuario("ana");
  await invitar(a, 2, { sinPaso: true });
  assert.equal((await leerSaldo(db, "ana")).total, 0);
  await invitar(a, 2, { desde: 2 });
  const s = await leerSaldo(db, "ana");
  assert.equal(s.invitados, 2);
  assert.equal(s.invitacion, 200);
});

test("canjear gasta los puntos por origen y abre el acceso", async () => {
  const { db, usuario, invitar, aprender, redes } = await base();
  const a = await usuario("ana");
  await invitar(a, 5);
  await aprender(a, 150, "camino:x");
  await redes(a, "seguir-instagram");
  await redes(a, "seguir-tiktok");
  await redes(a, "comentar-codigo");
  const antes = await leerSaldo(db, "ana");
  // Cada invitada suma 100 y además tiene sus pasos de aprender: los de la propia Ana son 150.
  assert.equal(antes.invitacion, 500);
  assert.equal(antes.redes, 50);
  assert.equal(antes.aprendizaje, 150);
  assert.equal(await canjear(db, a, "atajos-ia"), "canjeado");
  const c = (await db`select puntos_invitacion, puntos_aprendizaje, puntos_redes from canjes where usuario_id = ${a.id}`)[0];
  assert.deepEqual(c, { puntos_invitacion: 350, puntos_aprendizaje: 100, puntos_redes: 50 });
  const despues = await leerSaldo(db, "ana");
  assert.deepEqual([despues.invitacion, despues.aprendizaje, despues.redes], [150, 50, 0]);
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
  // Un solo canje: solo uno de los dos productos quedó abierto. Atajos de IA abre además la guía de su camino.
  assert.equal((await db`select 1 from derechos where usuario_id = ${a.id} and contenido_slug in ('atajos-ia', 'atajos-visuales')`).length, 1);
  assert.equal((await db`select 1 from canjes where usuario_id = ${a.id}`).length, 1);
});

test("no cobra puntos por contenido sin publicar", async () => {
  const { db, usuario, invitar } = await base();
  const a = await usuario("ana");
  await invitar(a, 5);
  assert.equal(await canjear(db, a, "ruta-claude-tramo-pago"), "sin-contenido");
  await db`update contenido_pago set publicado = false where slug = 'atajos-ia'`;
  assert.equal(await canjear(db, a, "atajos-ia"), "sin-contenido");
  assert.equal((await leerSaldo(db, "ana")).invitacion, 500);
});

test("sin las migraciones el saldo se sigue leyendo y no se canjea", async () => {
  const { db, usuario, invitar } = await base({ migraciones: false });
  const a = await usuario("ana");
  await invitar(a, 1);
  assert.equal((await leerSaldo(db, "ana")).total, 100);
  assert.deepEqual(await misCanjes(db, "ana"), []);
  assert.equal(await canjear(db, a, "atajos-ia"), "no-canjeable");
});

test("los puntos de redes valen una sola vez por acción", async () => {
  const { db, usuario } = await base();
  const a = await usuario("ana");
  assert.equal(await registrarPuntosRedes(db, a.id, "seguir-instagram", { huella: "h1" }), "registrado");
  assert.equal(await registrarPuntosRedes(db, a.id, "seguir-instagram", { huella: "h2" }), "ya-registrado");
  assert.equal(await registrarPuntosRedes(db, a.id, "dar-like", {}), "accion-desconocida");
  assert.equal(await registrarPuntosRedes(db, a.id, "comentar-codigo", { referencia: "c1" }), "registrado");
  assert.equal((await leerSaldo(db, "ana")).redes, 30);
});

test("invitar a muchas personas en un día no es atípico", async () => {
  const { db, usuario, invitar } = await base();
  const a = await usuario("ana");
  await invitar(a, 12);
  assert.equal(await revisarInvitaciones(db, a.id), 0);
  assert.equal((await leerSaldo(db, "ana")).invitacion, 1200);
});

test("correos con el mismo patrón y primer paso en menos de 30 segundos", async () => {
  assert.equal(patronDeCorreo("Ana.Perez+2@x.co"), patronDeCorreo("anaperez7@x.co"));
  const { db, usuario, invitar } = await base();
  const a = await usuario("ana");
  await invitar(a, 3, { correo: (i) => `ventas${i}@x.co` });
  assert.equal(await revisarInvitaciones(db, a.id), 300);
  const b = await usuario("beto");
  // Cuenta y primer paso el mismo día: 9 días de cuenta y 9 de paso dejan 0 segundos entre los dos.
  await invitar(b, 1, { diasCuenta: 9, diasPaso: 9 });
  assert.equal(await revisarInvitaciones(db, b.id), 100);
  assert.equal((await pendientes(db)).at(-1).motivo, "primer-paso-en-menos-de-30-segundos");
});

test("más del 70 % de invitados sin actividad después congela a los quietos", async () => {
  const { db, usuario, invitar } = await base();
  const a = await usuario("ana");
  await invitar(a, 4, { eventos: 1 });
  await invitar(a, 1, { eventos: 3, desde: 4 });
  assert.equal(await revisarInvitaciones(db, a.id), 400);
  const b = await usuario("beto");
  await invitar(b, 5, { eventos: 3 });
  assert.equal(await revisarInvitaciones(db, b.id), 0);
});

test("el mismo pantallazo en dos cuentas congela los puntos de las dos", async () => {
  const { db, usuario, redes } = await base();
  const a = await usuario("ana");
  const b = await usuario("beto");
  await redes(a, "seguir-instagram", { huella: "igual" });
  await redes(b, "seguir-instagram", { huella: "igual" });
  assert.equal(await revisarRedes(db, a.id), 2);
  assert.equal((await leerSaldo(db, "ana")).redes, 0);
  assert.equal((await leerSaldo(db, "beto")).redes, 0);
  assert.equal((await leerSaldo(db, "ana")).congelados, 20);
});

test("un código de comentario repetido congela los puntos", async () => {
  const { db, usuario, redes } = await base();
  const a = await usuario("ana");
  const b = await usuario("beto");
  await redes(a, "comentar-codigo", { referencia: "c9" });
  await redes(b, "comentar-codigo", { referencia: "c9" });
  assert.equal(await revisarRedes(db, b.id), 2);
  assert.equal((await pendientes(db))[0].motivo, "codigo-de-comentario-repetido");
});

test("liberar devuelve los puntos y revocar los quita", async () => {
  const { db, usuario, invitar } = await base();
  const a = await usuario("ana");
  await invitar(a, 2);
  await congelar(db, a.id, "invitacion", (await db`select referido_id as id from referidos where aliado_id = ${a.id}`).map((f) => f.id), "prueba");
  const lista = await pendientes(db);
  assert.equal(lista.length, 2);
  assert.equal((await resolver(db, lista[0].id, "liberar")).ok, true);
  assert.equal((await resolver(db, lista[1].id, "revocar")).ok, true);
  assert.equal((await resolver(db, lista[1].id, "liberar")).ok, false, "ya estaba resuelto");
  assert.equal((await leerSaldo(db, "ana")).invitacion, 100);
  assert.equal((await pendientes(db)).length, 0);
});

test("revocar puntos ya canjeados retira el acceso y devuelve el canje", async () => {
  const { db, usuario, invitar } = await base();
  const a = await usuario("ana");
  const ids = await invitar(a, 5);
  assert.equal(await canjear(db, a, "atajos-ia"), "canjeado");
  await congelar(db, a.id, "invitacion", [ids[0]], "prueba");
  const [c] = await pendientes(db);
  const r = await resolver(db, c.id, "revocar");
  assert.deepEqual(r.canjesRevocados, ["atajos-ia"]);
  assert.deepEqual(await misCanjes(db, "ana"), []);
  assert.equal((await leerSaldo(db, "ana")).invitacion, 400);
  assert.equal(await canjear(db, a, "atajos-ia"), "puntos-insuficientes");
});
