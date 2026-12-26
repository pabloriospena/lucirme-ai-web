// El registro para pasar del Paso 1: solo pide cuenta en pasos gratis desde el 2.
import { test } from "node:test";
import assert from "node:assert/strict";
import { pideCuenta, urlRegistro } from "../src/lib/registro-paso.ts";
import { CAMINOS_NUEVOS, CAMINOS_NUEVOS_PUBLICADOS } from "../src/data/caminos-nuevos.ts";

test("el primer paso y lo de Premium no piden cuenta", () => {
  process.env.VERCEL_ENV = "preview"; // se revisan también los que aún no se publican
  for (const c of CAMINOS_NUEVOS) {
    for (const p of c.pasos) assert.equal(pideCuenta(`/camino/${c.slug}/paso-${p.numero}`), p.numero >= 2 && !p.soloPremium, p.slug);
    assert.equal(pideCuenta(`/camino/${c.slug}`), false);
  }
  assert.ok(CAMINOS_NUEVOS_PUBLICADOS.length > 0);
});

test("caminos anteriores y rutas", () => {
  for (const r of [
    "/camino/presentaciones/paso-2", "/camino/carrera-profesional/paso-7", "/camino/imagenes-y-videos/paso-8", "/camino/informacion-y-sintesis/paso-2",
    "/ruta-claude/paso-2", "/ruta-claude/paso-4", "/ruta-product/paso-1", "/ruta-product/paso-1/ejemplo-discovery", "/ruta-product/paso-2", "/ruta-product/paso-3/guia-lanzamiento", "/ruta-web/paso-5",
  ]) assert.ok(pideCuenta(r), r);
  for (const r of [
    "/camino/presentaciones/paso-1", "/ruta-claude", "/ruta-claude/paso-0", "/ruta-claude/paso-1", "/ruta-claude/paso-5", "/ruta-claude/paso-7",
    "/ruta-evidencia/paso-2", "/ruta-product/paso-0", "/ruta-product/paso-0/intro", "/ruta-web/paso-1", "/ruta-web/paso-6", "/camino/no-existe/paso-2", "/v2/entrar",
  ]) assert.ok(!pideCuenta(r), r);
});

test("la vuelta queda en la dirección de registro", () => {
  const u = new URL(urlRegistro("/camino/que-no-te-enganen/paso-2?utm_source=correo"), "https://lucirme.com");
  assert.equal(u.pathname, "/v2/entrar");
  assert.equal(u.searchParams.get("redirect_url"), "/camino/que-no-te-enganen/paso-2?utm_source=correo");
  assert.equal(u.searchParams.get("crear"), "1");
});
