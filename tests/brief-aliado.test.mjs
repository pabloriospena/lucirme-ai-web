import { test } from "node:test";
import assert from "node:assert/strict";
import { leerBriefAliado } from "../src/lib/brief-aliado.ts";

const BIEN = {
  name: "Aliado Ejemplo", email: "Aliado@Ejemplo.co", empresa: "Empresa Ejemplo", dedica: "Comercio", personas: "12",
  contacto: "Persona Ejemplo, gerente", problema: "Los reportes tardan", autorizo: true,
};

test("un brief completo pasa y el correo queda en minúsculas", () => {
  const b = leerBriefAliado(BIEN);
  assert.equal(b.errores, null);
  assert.equal(b.correo, "aliado@ejemplo.co");
  assert.equal(b.detalle.empresa, "Empresa Ejemplo");
  assert.equal(b.detalle.decide, undefined);
  assert.match(b.resumen, /por cotizar \| Problema Los reportes tardan \| Se dedica a Comercio/);
});

test("pide los datos mínimos y la casilla", () => {
  for (const clave of ["name", "email", "empresa", "dedica", "personas", "contacto", "problema", "autorizo"]) {
    assert.ok(leerBriefAliado({ ...BIEN, [clave]: "" }).errores, clave);
  }
});

test("el resumen para MailerLite no pasa de 1024 caracteres", () => {
  const b = leerBriefAliado({ ...BIEN, problema: "a ".repeat(600), herramientas: "b".repeat(400), siguiente: "c".repeat(400) });
  assert.ok(b.resumen.length <= 1024);
  assert.equal(b.detalle.problema.length <= 800, true);
});
