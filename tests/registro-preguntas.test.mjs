// Las preguntas de /empezar al registrarse: a quién se le muestran, qué tema sale marcado y a dónde vuelve.
import { test } from "node:test";
import assert from "node:assert/strict";
import { caminoDeDestino, esCuentaNueva, esPaso, temaDeCamino, urlTrasRegistro, vueltaSegura } from "../src/lib/registro-preguntas.ts";
import { pideCuenta } from "../src/lib/registro-paso.ts";
import { todosLosCaminos } from "../src/data/caminos-45.ts";
import { PARA_TODOS, TEMAS_RUTA } from "../src/data/ruta-personas.ts";

test("cada paso que pide cuenta pasa por las preguntas y vuelve al mismo paso", () => {
  let vistos = 0;
  for (const c of todosLosCaminos()) {
    for (const p of c.pasos) {
      const paso = p.url.split("#")[0];
      if (!pideCuenta(paso)) continue;
      vistos++;
      const u = new URL(urlTrasRegistro(`${paso}?utm_source=correo`), "https://lucirme.com");
      assert.equal(u.pathname, "/empezar", paso);
      assert.equal(u.searchParams.get("registro"), "1");
      assert.equal(u.searchParams.get("vuelta"), `${paso}?utm_source=correo`);
      assert.equal(caminoDeDestino(paso), c.slug, paso);
    }
  }
  assert.ok(vistos > 40);
});

test("sale marcado el tema del camino, salvo en los caminos para cualquier persona", () => {
  for (const c of todosLosCaminos()) {
    const tema = temaDeCamino(c.slug);
    if (PARA_TODOS.includes(c.slug)) assert.equal(tema, undefined, c.slug);
    else assert.ok(TEMAS_RUTA.some((t) => t.clave === tema), c.slug);
  }
  assert.equal(temaDeCamino(caminoDeDestino("/ruta-claude/paso-2")), "prompts");
  assert.equal(temaDeCamino(caminoDeDestino("/ruta-product/paso-1/ejemplo-discovery")), "producto");
  assert.equal(temaDeCamino(caminoDeDestino("/camino/carrera-profesional/paso-3")), "carrera");
  assert.equal(temaDeCamino(undefined), undefined);
});

test("productos, equipos, portal y pagos no se interrumpen", () => {
  for (const r of ["/metas/mi-lista", "/al-peso/tablero", "/equipo/abc", "/portal", "/comparador-proveedores/nuevo", "/propuestas/x", "/empezar/ruta?guardar=1", "/premium", "/descubre"]) {
    assert.equal(urlTrasRegistro(r), r, r);
  }
  for (const r of ["/", "/recursos", "/v2/destino", "/v2/mi-cuenta"]) assert.ok(urlTrasRegistro(r).startsWith("/empezar?registro=1&vuelta="), r);
});

test("reconoce cuándo la vuelta es un paso", () => {
  for (const r of ["/camino/carrera-profesional/paso-2", "/ruta-product/paso-1/ejemplo-discovery", "/recursos/cv-con-ia", "/ruta-claude/paso-2?utm_source=x"]) assert.ok(esPaso(r), r);
  for (const r of ["/v2/destino", "/camino/web", "/recursos"]) assert.ok(!esPaso(r), r);
});

test("la vuelta nunca sale del sitio", () => {
  for (const r of ["https://otra.com", "//otra.com", "/\\otra.com", "/\t/otra.com", "javascript:alert(1)", "", null]) {
    assert.equal(vueltaSegura(r), "/v2/destino", String(r));
  }
  assert.equal(vueltaSegura("/camino/web"), "/camino/web");
});

test("cuenta nueva es la creada hace pocos minutos", () => {
  const ahora = Date.parse("2026-12-30T12:00:00Z");
  assert.equal(esCuentaNueva(ahora - 60_000, ahora), true);
  assert.equal(esCuentaNueva(ahora - 3_600_000, ahora), false);
  assert.equal(esCuentaNueva(undefined, ahora), false);
});
