// La entrada de una persona nueva: puertas, primer logro, vuelta del registro y medición.
import test from "node:test";
import assert from "node:assert/strict";
import { esAnclaDePuerta, leerEntrada, llegaPorPuerta, urlGuardarMapa, vueltaBienvenida, RESULTADOS } from "../src/lib/entrada.ts";
import { LOGROS } from "../src/data/entrada.ts";
import { contenidoValido } from "../src/lib/progreso-db.ts";
import { urlTrasRegistro, vueltaSegura } from "../src/lib/registro-preguntas.ts";

const q = (s) => new URLSearchParams(s);

test("cada enlace entra por su puerta", () => {
  assert.deepEqual(leerEntrada(q("")), { puerta: "inicio", resultado: "hoja", codigo: "" });
  assert.deepEqual(leerEntrada(q("utm_source=instagram&utm_medium=reel&utm_campaign=ruta_decidir")), { puerta: "ruta", resultado: "decidir", codigo: "" });
  assert.deepEqual(leerEntrada(q("ref=ABC12345")), { puerta: "invitacion", resultado: "decidir", codigo: "abc12345" });
  assert.equal(leerEntrada(q("ref=abc12345&utm_source=invitacion&utm_campaign=vitrina")).puerta, "impulsor");
  assert.equal(leerEntrada(q("puerta=impulsor&r=evidencia")).resultado, "evidencia");
  assert.deepEqual(leerEntrada(q("puerta=otra&r=nada&ref=../x")), { puerta: "inicio", resultado: "hoja", codigo: "" });
});

test("solo las invitaciones, los negocios y las publicaciones salen del inicio", () => {
  for (const s of ["ref=abc12345", "utm_campaign=ruta_idea", "ref=abc12345&utm_campaign=vitrina"]) assert.equal(llegaPorPuerta(q(s)), true, s);
  for (const s of ["", "utm_campaign=reel", "vista=puntos", "ref=abc12345&vista=puntos", "ref=mal"]) assert.equal(llegaPorPuerta(q(s)), false, s);
});

test("las anclas de la puerta siguen abriendo la puerta y las demás no", () => {
  for (const h of ["#puerta", "#plan", "#todo", "#puntos", "#ficha-plus", "#meta-empresa", "#premium", "#al-peso"]) assert.equal(esAnclaDePuerta(h), true, h);
  for (const h of ["", "#inicio", "#caminos", "#t-proxima-sesion", "#toString"]) assert.equal(esAnclaDePuerta(h), false, h);
});

test("cada primer logro es un paso que la cuenta sabe guardar", () => {
  for (const r of RESULTADOS) {
    const l = LOGROS[r];
    assert.ok(contenidoValido(l.slug), l.slug);
    assert.ok(l.prompt.texto.length > 40 && l.comprobacion && l.paso && l.sales, r);
  }
});

test("al crear la cuenta pasa por las preguntas y vuelve a su bienvenida", () => {
  const vuelta = vueltaBienvenida("impulsor", "idea");
  assert.equal(vueltaSegura(vuelta), vuelta);
  assert.equal(urlTrasRegistro(vuelta), `/empezar?registro=1&vuelta=${encodeURIComponent(vuelta)}`);
  assert.equal(urlGuardarMapa("impulsor", "idea"), `/v2/entrar?crear=1&redirect_url=${encodeURIComponent(vuelta)}`);
});
