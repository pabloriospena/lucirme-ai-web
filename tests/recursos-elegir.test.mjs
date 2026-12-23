import { test } from "node:test";
import assert from "node:assert/strict";
import { filasDeRecursos } from "../src/lib/recursos-elegir.ts";
import { puntosPorProbar } from "../src/lib/pruebas.ts";
import { minimoInvitacion, repartir } from "../src/lib/puntos.ts";
import { ejemploMesPremium, PUNTOS_MES_PREMIUM } from "../src/lib/premium-puntos.ts";

test("recursos muestra ocho filas con su primer paso", () => {
  const filas = filasDeRecursos();
  assert.equal(filas.length, 8);
  assert.deepEqual(filas.map((f) => f.paso.url), [
    "/recursos/presentaciones-con-ia", "/recursos/guia-notebooklm", "/ruta-claude/paso-0", "/ruta-product/paso-0",
    "/ruta-evidencia/paso-0", "/camino/carrera-profesional/paso-1", "/recursos/crear-imagenes-ia", "/ruta-web/paso-1",
  ]);
  assert.deepEqual(filas.map((f) => f.paso.numero), [1, 1, 0, 0, 0, 1, 1, 1]);
  assert.ok(filas.every((f) => f.etiqueta && f.paraQuien && f.estado === "sin-empezar"));
});

test("el camino empezado sube y sigue por el paso que falta", () => {
  const [primera, segunda] = filasDeRecursos({ "ruta-claude-paso-0": "aplicada", "web-paso-2": "leida" });
  assert.equal(primera.slug, "claude");
  assert.equal(primera.estado, "en-curso");
  assert.equal(primera.paso.numero, 1);
  assert.equal(segunda.slug, "presentaciones");
});

test("lo de pago que está a la venta muestra su precio", () => {
  const antes = process.env.VERCEL_ENV;
  process.env.VERCEL_ENV = "production";
  const pago = Object.fromEntries(filasDeRecursos().map((f) => [f.slug, f.pago.join(" ")]));
  process.env.VERCEL_ENV = antes;
  if (antes === undefined) delete process.env.VERCEL_ENV;
  assert.match(pago["imagenes-y-videos"], /5 USD/);
  assert.match(pago.presentaciones, /Bot de presentaciones, 5 USD/);
  assert.match(pago["carrera-profesional"], /5 USD/, "el plan de carrera salió de la guía gratis y se vende");
  assert.match(pago.claude, /5 USD/);
  assert.match(pago.presentaciones, /solo en Premium/);
  assert.equal(pago.web, "3 pasos más, solo en Premium.");
});

test("el ejemplo de la ventana alcanza para un mes y con menos invitados no", () => {
  assert.equal(minimoInvitacion(PUNTOS_MES_PREMIUM), 400);
  assert.ok(repartir(PUNTOS_MES_PREMIUM, { invitacion: 400, aprendizaje: 0, redes: 0, pruebas: 800 }));
  assert.equal(repartir(PUNTOS_MES_PREMIUM, { invitacion: 300, aprendizaje: 0, redes: 0, pruebas: 900 }), null);
});

test("el ejemplo sigue los proyectos abiertos y nunca baja de 4 invitados", () => {
  assert.deepEqual(ejemploMesPremium(0), { invitados: 12, proyectos: 0 });
  assert.deepEqual(ejemploMesPremium(100), { invitados: 11, proyectos: 1 });
  assert.deepEqual(ejemploMesPremium(800), { invitados: 4, proyectos: 8 });
  assert.deepEqual(ejemploMesPremium(2000), { invitados: 4, proyectos: 8 });
});

test("sin base, producción no cuenta proyectos y la vista previa cuenta los de ejemplo", async () => {
  const antes = { env: process.env.VERCEL_ENV, db: process.env.DATABASE_URL };
  delete process.env.DATABASE_URL;
  process.env.VERCEL_ENV = "production";
  assert.equal(await puntosPorProbar(), 0);
  process.env.VERCEL_ENV = "preview";
  assert.equal(await puntosPorProbar(), 300);
  for (const [k, v] of [["VERCEL_ENV", antes.env], ["DATABASE_URL", antes.db]]) v === undefined ? delete process.env[k] : (process.env[k] = v);
});
