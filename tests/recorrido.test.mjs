// Recorrido guiado en toda la web: zonas, pasos, textos y lo que se recuerda.
import { test } from "node:test";
import assert from "node:assert/strict";
import { PREGUNTA, conVista, esPanelDeEquipo, leerGuardado, pasosDe, seOfrece, zonaAuto, zonaManual } from "../src/lib/recorrido.ts";

test("solo se ofrece en sus cinco zonas", () => {
  assert.equal(zonaAuto("/"), "general");
  assert.equal(zonaAuto("/recursos"), "general");
  assert.equal(zonaAuto("/camino/automatiza-tareas"), "camino");
  assert.equal(zonaAuto("/ruta-claude"), "camino");
  assert.equal(zonaAuto("/v2/mi-cuenta"), "cuenta");
  assert.equal(zonaAuto("/empresas/"), "empresas");
  for (const fuera of ["/camino/presentaciones/ordenar-ideas", "/ruta-claude/paso-1", "/empezar", "/empresas/empezar", "/v2/entrar", "/sign-up", "/v2/logro", "/terminos", "/privacidad", "/metas", "/metas/mi-ano", "/premium", "/recursos/prompts", "/v2/mi-cuenta/premium"]) {
    assert.equal(zonaAuto(fuera), undefined, fuera);
  }
});

test("Ver recorrido repite la zona o el general", () => {
  assert.equal(zonaManual("/premium"), "general");
  assert.equal(zonaManual("/empresas/empezar"), "empresas");
  assert.equal(zonaManual("/camino/x"), "camino");
});

test("el panel de equipo no incluye tareas, pago ni bienvenida", () => {
  for (const si of ["/equipo/abc", "/equipo/abc/mapa", "/equipo/abc/evidencias", "/equipo/abc/personas", "/equipo/abc/avance"]) assert.ok(esPanelDeEquipo(si), si);
  for (const no of ["/equipo", "/equipo/abc/proy", "/equipo/abc/proy/tarea", "/equipo/abc/plan-y-pago", "/equipo/abc/bienvenida"]) assert.ok(!esPanelDeEquipo(no), no);
});

test("textos de la especificación y alternativas", () => {
  assert.equal(pasosDe("general", false).length, 5);
  assert.equal(pasosDe("general", false)[4][0].texto, "Entra gratis para guardar tu avance.");
  assert.equal(pasosDe("general", true)[4][0].texto, "En Mi cuenta está tu avance y lo que sigue.");
  assert.equal(pasosDe("camino", true)[0][0].texto, "Este es el paso que te toca.");
  assert.deepEqual(pasosDe("cuenta", true)[1].map((o) => o.clave), ["caja", "progreso"]);
  assert.deepEqual(pasosDe("equipo", true)[2].map((o) => o.clave), ["personas", "evidencias"]);
  const todo = Object.values(PREGUNTA).join(" ") + ["general", "camino", "cuenta", "empresas", "equipo"].flatMap((z) => pasosDe(z, false).flat().map((o) => o.texto)).join(" ");
  assert.doesNotMatch(todo, /borrador|—/i);
});

test("saltar apaga todo y una zona vista no vuelve", () => {
  const nuevo = leerGuardado(null);
  assert.ok(seOfrece(nuevo, "general"));
  const visto = conVista(nuevo, "general");
  assert.ok(!seOfrece(visto, "general"));
  assert.ok(seOfrece(visto, "camino"));
  assert.ok(!seOfrece({ ...visto, saltado: true }, "camino"));
  assert.ok(seOfrece(leerGuardado("no es json"), "general"));
});
