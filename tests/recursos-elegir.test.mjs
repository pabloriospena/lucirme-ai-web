import { test } from "node:test";
import assert from "node:assert/strict";
import { puntosPorProbar } from "../src/lib/pruebas.ts";
import { minimoInvitacion, repartir } from "../src/lib/puntos.ts";
import { ejemploMesPremium, PUNTOS_MES_PREMIUM } from "../src/lib/premium-puntos.ts";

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
