// Invitar tras un resultado y el primer paso de la meta Crear. Sin red.
import { test } from "node:test";
import assert from "node:assert/strict";
import { enlaceInvitar, esPasoInvitable, TEXTO_PASO, MENSAJE_PASO } from "../src/lib/invitacion-resultado.ts";
import { huecosDe, armarTexto } from "../src/lib/prompt-listo.ts";
import { caminoNuevoPorSlug } from "../src/data/caminos-nuevos.ts";

test("el enlace lleva el código de quien invita y de dónde salió", () => {
  const u = new URL(enlaceInvitar("https://lucirme.com", "/camino/marketing/paso-1", "paso", "abc12345"));
  assert.equal(u.pathname, "/camino/marketing/paso-1");
  assert.deepEqual(Object.fromEntries(u.searchParams), { ref: "abc12345", utm_source: "invitacion", utm_medium: "referido", utm_campaign: "paso" });
  assert.equal(new URL(enlaceInvitar("https://lucirme.com", "/diagnostico-ia", "informe")).searchParams.has("ref"), false);
});

test("solo los pasos gratis de un camino invitan", () => {
  const caminos = [{ pasos: [
    { url: "/camino/x/paso-1", acceso: "gratis" },
    { url: "/camino/x/paso-2", acceso: "gratis", soloPremium: true },
    { url: "/ruta-claude/paso-5", acceso: "de-pago" },
    { url: "/v2/paso/crear-imagenes-ia?desde=camino" },
  ] }];
  assert.equal(esPasoInvitable("/camino/x/paso-1/", caminos), true);
  assert.equal(esPasoInvitable("/v2/paso/crear-imagenes-ia", caminos), true);
  for (const no of ["/camino/x/paso-2", "/ruta-claude/paso-5", "/premium", "/"]) assert.equal(esPasoInvitable(no, caminos), false);
});

test("lo que se publica no lleva dos puntos, comillas ni paréntesis", () => {
  for (const t of [TEXTO_PASO, MENSAJE_PASO]) assert.doesNotMatch(t, /[:"“”()—]/);
});

test("el paso 1 de Crear tiene cinco campos y el paso 2 reutiliza cuatro", () => {
  const camino = caminoNuevoPorSlug("primera-herramienta");
  const prompt = (n) => camino.pasos[n].secciones.find((s) => s.prompt).prompt;
  const uno = prompt(0), claves = huecosDe(uno.texto).map((h) => h.clave);
  assert.equal(claves.length, 5);
  assert.deepEqual(Object.keys(uno.etiquetas).sort(), [...claves].sort());
  const dos = huecosDe(prompt(1).texto).map((h) => h.clave);
  assert.ok(dos.every((c) => claves.includes(c)), dos.join());
  assert.match(armarTexto(uno.texto, { "QUIÉN": "mis clientes" }), /La va a usar mis clientes\./);
});
