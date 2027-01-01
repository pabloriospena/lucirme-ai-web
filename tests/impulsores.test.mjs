// Impulsores, Convocatoria abierta y precios por país (1 ene 2027). Sin base: lo que se puede comprobar solo con el código.
import test from "node:test";
import assert from "node:assert/strict";
import { enlaceSeguro, enlaceVitrina, leerNegocio, redDe } from "../src/lib/impulsores.ts";
import { leerPostulacion } from "../src/lib/convocatoria.ts";
import { textoPrecio } from "../src/data/precios.ts";
import { ofertaDe } from "../src/data/oferta-caminos.ts";
import { CAMINOS } from "../src/data/caminos.ts";
import { CAMINO_CLAUDE, CAMINO_EVIDENCIA } from "../src/data/caminos-con-ejemplos.ts";
import { fichasMarco } from "../src/data/marco-fichas.ts";
import { visita } from "../src/lib/visita.ts";

test("el negocio solo entra con un enlace https de verdad", () => {
  assert.equal(enlaceSeguro("mitienda.co/x"), "https://mitienda.co/x");
  for (const malo of ["javascript:alert(1)", "http://a.co", "https://localhost", "https://u:p@a.co", "a b.co"]) assert.equal(enlaceSeguro(malo), "");
  assert.equal(leerNegocio({ nombre: "Café", vende: "Café", paraQuien: "Todos", enlace: "" }).falta, "enlace");
  assert.equal(redDe("https://vm.tiktok.com/x"), "tiktok");
  assert.equal(redDe("https://tiktok.com.otro.co/x"), undefined);
  assert.match(enlaceVitrina("https://lucirme.com", "abc1234"), /\?ref=abc1234&utm_source=invitacion&utm_medium=referido&utm_campaign=vitrina$/);
});

test("la postulación pide los tres datos y un correo", () => {
  const base = { negocio: "Panadería", problema: "No sé qué producir", compartirCon: "Mis clientes", email: "a@b.co" };
  assert.ok(leerPostulacion(base).datos);
  for (const k of Object.keys(base)) assert.equal(leerPostulacion({ ...base, [k]: "" }).falta, k);
});

// Fuera de Vite, la vista previa de Vercel evita leer import.meta.env al armar las formas de pago.
process.env.VERCEL_ENV = "preview";

const en = (moneda, que) => visita.run({ moneda }, que);

test("los precios salen en pesos en Colombia y en dólares fuera", () => {
  assert.equal(en("COP", () => textoPrecio("atajos-ia")), "16.000 COP");
  assert.equal(en("USD", () => textoPrecio("atajos-ia")), "5 USD");
  assert.equal(en("COP", () => textoPrecio("ebook-pm")), "54.500 COP");
  assert.match(en("COP", () => ofertaDe("kit-evidencia")), /^16\.000 COP o /);
});

test("los caminos cambian de moneda en cada visita, no al arrancar", () => {
  const textos = () => [...CAMINOS, CAMINO_CLAUDE, CAMINO_EVIDENCIA].flatMap((c) => c.pasos.flatMap((p) => [p.precio, p.etiqueta])).filter(Boolean).join(" | ");
  assert.match(en("COP", textos), /COP/);
  assert.doesNotMatch(en("COP", textos), /USD/);
  assert.match(en("USD", textos), /USD/);
  assert.doesNotMatch(en("USD", textos), /COP/);
});

test("las fichas no muestran en dólares lo que solo se cobra en pesos", () => {
  const de = (moneda) => Object.fromEntries(fichasMarco(moneda).fichas.map((f) => [f.clave, f]));
  const co = de("COP");
  const fuera = de("USD");
  for (const f of Object.values(co)) assert.doesNotMatch(`${f.plata} ${f.nota ?? ""}`, /USD/, f.clave);
  for (const k of ["alertas", "contrato", "comparador", "propuesta", "prototipo", "probar", "plus"]) assert.match(fuera[k].plata, /COP/, k);
  assert.match(fuera.premium.plata, /8 USD/);
  assert.match(fuera.autonomo.plata, /USD/);
});
