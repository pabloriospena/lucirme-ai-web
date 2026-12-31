// Diagnóstico de uso de IA: cuentas del informe, protección de grupos pequeños y la revisión con IA. Sin red.
import { test } from "node:test";
import assert from "node:assert/strict";
import { accionesDe, armarInforme, gruposPorArea, nivelDe, rubrica, tareasTop, urlCaminoTarea } from "../src/lib/diagnostico-ia/calculo.ts";
import { informeEjemplo } from "../src/lib/diagnostico-ia/ejemplo.ts";
import { leerLlaves, slugDe, sumarLlave } from "../src/lib/diagnostico-ia/datos.ts";
import { responderPregunta, revisarPedido } from "../src/lib/diagnostico-ia/ia.ts";

const r = (area, mas = {}) => ({ area, freq: 2, use: 2, ctx: 2, check: 2, data: 2, task: 0, hours: 2, block: 0, crit: [true, false, false, false, false], practiced: true, theme: 4, ...mas });
const varias = (area, n, mas) => Array.from({ length: n }, () => r(area, mas));

test("los niveles salen de las preguntas 2 a 6", () => {
  assert.deepEqual([0, 4, 5, 9, 10, 12, 13, 15].map(nivelDe), [0, 0, 1, 1, 2, 2, 3, 3]);
});

test("con menos de 5 respuestas solo se ve el conteo", () => {
  const i = armarInforme(varias("ven", 4), { invitados: 10 });
  assert.equal(i.bloqueado, true);
  assert.deepEqual([i.n, i.total, i.score, i.grupos.length, i.tareas.length], [4, 10, 0, 0, 0]);
});

test("un área pequeña no se puede deducir restando del total", () => {
  const { grupos, ocultas, mezcla } = gruposPorArea([...varias("ven", 6), ...varias("mkt", 7), ...varias("fin", 1)]);
  assert.deepEqual(grupos.map((g) => [g.id, g.n]), [["mkt", 7], ["mix", 7]]);
  assert.deepEqual(ocultas, ["fin", "ven"]);
  assert.equal(mezcla, true);
  // Sin ningún área de 5 no se muestra ninguna.
  assert.equal(gruposPorArea([...varias("ven", 2), ...varias("fin", 2)]).grupos.length, 0);
});

test("una tarea aparece con 3 personas o más", () => {
  assert.equal(tareasTop(varias("ven", 2)).length, 0);
  assert.equal(tareasTop(varias("ven", 3))[0].horas, 18);
  assert.equal(tareasTop(varias("otr", 5)).length, 0);
});

test("el plan gratis no manda al navegador nada del informe completo", () => {
  const i = armarInforme(varias("ven", 8, { data: 0 }), { plan: "gratis", anterior: varias("ven", 8) });
  assert.deepEqual([i.grupos, i.say, i.does, i.crit, i.block, i.themes, i.antes], [[], null, null, null, null, null, null]);
  assert.equal(i.insight.key, "data");
  assert.deepEqual(accionesDe(i), ["data", "task", "ctx"]);
});

test("quien salta la práctica no baja el promedio", () => {
  const i = armarInforme([...varias("ven", 5), ...varias("ven", 3, { practiced: false, crit: [false, false, false, false, false] })]);
  assert.equal(i.grupos[0].practica, 1);
  assert.equal(armarInforme(varias("ven", 6, { practiced: false })).say, null);
});

test("el equipo de ejemplo tiene dos mediciones", () => {
  const i = informeEjemplo(2);
  assert.deepEqual([i.n, i.total, Boolean(i.antes)], [38, 46, true]);
  assert.equal(informeEjemplo(1).antes, null);
});

test("caminos, direcciones y llaves", () => {
  assert.equal(urlCaminoTarea("ven", 0), "/camino/cotizaciones-en-minutos");
  assert.equal(urlCaminoTarea("otr", 0), "/recursos");
  assert.equal(slugDe("Muebles La Ladera & Cía."), "muebles-la-ladera-cia");
  assert.equal(slugDe("¿?"), "equipo");
  const llave = "a".repeat(32);
  assert.deepEqual(leerLlaves(sumarLlave("malo~x.y", "uno", llave)), [["uno", llave]]);
  assert.deepEqual(rubrica("Escribe un correo para mi jefe, máximo 50 palabras"), [true, true, true, false, true]);
});

test("la IA revisa el pedido y, si falla o responde raro, no devuelve nada", async () => {
  const antes = process.env.GROQ_API_KEY;
  process.env.GROQ_API_KEY = "prueba";
  const con = (content, ok = true) => async () => ({ ok, status: ok ? 200 : 500, json: async () => ({ choices: [{ message: { content } }] }) });
  const bien = await revisarPedido("haz algo", "caso", "es", con('{"criterios":[true,false,true,false,false],"mejor":"Mejor así"}'));
  assert.deepEqual(bien, { crit: [true, false, true, false, false], mejor: "Mejor así" });
  assert.equal(await revisarPedido("haz algo", "caso", "es", con("no es json")), null);
  assert.equal(await revisarPedido("haz algo", "caso", "es", con("", false)), null);
  assert.equal(await responderPregunta({ n: 5 }, "¿qué?", "es", con("Van bien.")), "Van bien.");
  process.env.GROQ_API_KEY = "";
  assert.equal(await responderPregunta({ n: 5 }, "¿qué?", "es", con("Van bien.")), null);
  process.env.GROQ_API_KEY = antes ?? "";
});

test("crear pide cuenta y responder no la consulta", async () => {
  const { crear, responder } = await import("../src/lib/diagnostico-ia/servidor.ts");
  const db = async () => [];
  const sin = await crear(db, { nombre: "Equipo", areas: ["ven"] }, undefined, { contar: async () => 1, quien: "x", cobroAbierto: false, cuenta: async () => undefined });
  assert.equal(sin.status, 401);
  assert.match(sin.cuerpo.ir, /^\/v2\/entrar\?crear=1&redirect_url=/);
  const r = await responder(db, { slug: "no-existe" }, { contar: async () => 1, quien: "x", cobroAbierto: false, cuenta: async () => assert.fail("quien responde no usa cuenta") });
  assert.equal(r.status, 409);
});
