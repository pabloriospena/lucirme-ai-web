import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { entradaPorUtm, limpiarUtm, utmACookie, utmDeCookie, utmDeParametros } from "../src/lib/utm.ts";
import { cuerpoDeEvento, medicionActiva } from "../src/lib/medicion.ts";
import { enlaceDeHotmartValido } from "../src/lib/pagos/disponible.ts";

test("el UTM se limpia: minúsculas, sin tildes ni signos, máximo 40", () => {
  assert.equal(limpiarUtm(" Ruta_Évidencia! "), "ruta_evidencia");
  assert.equal(limpiarUtm("a".repeat(80)).length, 40);
  assert.equal(limpiarUtm(undefined), "");
});

test("un enlace sin UTM no deja nada, y uno con UTM deja solo fuente, medio y campaña", () => {
  assert.equal(utmDeParametros(new URLSearchParams("ref=abc123")), undefined);
  assert.deepEqual(utmDeParametros(new URLSearchParams("utm_source=Instagram&utm_medium=story&x=1")), { source: "instagram", medium: "story" });
});

test("la cookie va y vuelve igual, y una cookie dañada no rompe nada", () => {
  const u = { source: "eafit", medium: "perfil", campaign: "presentaciones" };
  assert.deepEqual(utmDeCookie(utmACookie(u)), u);
  assert.deepEqual(utmDeCookie(utmACookie({ source: "eafit" })), { source: "eafit" });
  assert.equal(utmDeCookie("~~"), undefined);
  assert.equal(utmDeCookie(undefined), undefined);
});

test("la entrada por UTM solo cambia el camino y el aviso de la clase", () => {
  const caminos = ["presentaciones", "product-management"];
  assert.deepEqual(entradaPorUtm(undefined, caminos), {});
  assert.deepEqual(entradaPorUtm({ source: "algo-raro" }, caminos), {});
  assert.deepEqual(entradaPorUtm({ source: "instagram", campaign: "product-management" }, caminos), { camino: "product-management" });
  assert.deepEqual(entradaPorUtm({ source: "eafit" }, caminos), { claseEnVivo: true });
  // invitacion no cambia el inicio hasta decidir qué dato de quien invita se enseña.
  assert.deepEqual(entradaPorUtm({ source: "invitacion" }, caminos), {});
});

test("el evento de PostHog lleva el host, no lleva el correo y marca al equipo", () => {
  process.env.POSTHOG_EXCLUIR_CORREOS = "yo@ejemplo.co, otro@ejemplo.co";
  const c = cuerpoDeEvento("registro_cuenta", "id-1", { paso: "x" }, "YO@ejemplo.co");
  assert.equal(c.event, "registro_cuenta");
  assert.equal(c.distinct_id, "id-1");
  assert.equal(c.properties.$host, "lucirme.com");
  assert.equal(c.properties.interno, true);
  assert.ok(!JSON.stringify(c).includes("ejemplo.co"));
  assert.equal(cuerpoDeEvento("canje_hecho", "id-2", {}, "persona@x.co").properties.interno, false);
  delete process.env.POSTHOG_EXCLUIR_CORREOS;
});

test("fuera de producción no se envía nada a PostHog", () => {
  delete process.env.VERCEL_ENV;
  delete process.env.MEDICION_FORZAR;
  assert.equal(medicionActiva(), false);
  process.env.VERCEL_ENV = "preview";
  assert.equal(medicionActiva(), false);
  process.env.VERCEL_ENV = "production";
  assert.equal(medicionActiva(), true);
  delete process.env.VERCEL_ENV;
});

test("solo hay botón de pago con un enlace de Hotmart real", () => {
  assert.equal(enlaceDeHotmartValido("https://pay.hotmart.com/F107452795B"), true);
  assert.equal(enlaceDeHotmartValido("https://wa.me/573053046180"), false);
  assert.equal(enlaceDeHotmartValido(""), false);
  assert.equal(enlaceDeHotmartValido(undefined), false);
});

test("db/015 es aditiva, se puede correr dos veces y guarda el origen una sola vez", async () => {
  const pg = new PGlite();
  for (const f of readdirSync("db").filter((f) => f.endsWith(".sql")).sort()) {
    await pg.exec(readFileSync(`db/${f}`, "utf8").replace(/create extension[^;]*;/gi, ""));
  }
  await pg.exec(readFileSync("db/015_origen_cuenta.sql", "utf8"));
  const id = (await pg.query("insert into usuarios (clerk_user_id, email) values ('u1','u1@x.co') returning id")).rows[0].id;
  const guardar = (src) => pg.query(
    "update usuarios set origen_utm_source = $2, origen_at = now() where id = $1 and origen_at is null returning id", [id, src]);
  assert.equal((await guardar("instagram")).rows.length, 1);
  assert.equal((await guardar("eafit")).rows.length, 0);
  const f = (await pg.query("select origen_utm_source from usuarios where id = $1", [id])).rows[0];
  assert.equal(f.origen_utm_source, "instagram");
});
