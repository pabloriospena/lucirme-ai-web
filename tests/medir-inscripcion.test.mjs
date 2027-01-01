import { test } from "node:test";
import assert from "node:assert/strict";
import { eventosDeInscripcion } from "../src/lib/medir-inscripcion.ts";

const base = { evento: "claude-14ene", temas: [], conPropuesta: false, conCuenta: false, origen: { pagina: "/clases" } };

test("una inscripción aceptada sin cuenta cuenta los dos eventos de siempre", () => {
  const e = eventosDeInscripcion(base);
  assert.deepEqual(e.map(([n]) => n), ["avisarme_clase", "evento_inscripcion"]);
  assert.deepEqual(e[1][1], { producto: "personas", evento: "claude-14ene", con_tema: false, $pathname: "/clases" });
});

test("con cuenta solo evento_inscripcion, y la lista de espera solo avisarme_clase", () => {
  assert.deepEqual(eventosDeInscripcion({ ...base, conCuenta: true }).map(([n]) => n), ["evento_inscripcion"]);
  assert.deepEqual(eventosDeInscripcion({ ...base, evento: undefined }).map(([n]) => n), ["avisarme_clase"]);
});

test("el lugar del navegador solo vale si es uno de los del inicio, y las UTM viajan con el evento", () => {
  assert.equal(eventosDeInscripcion({ ...base, lugar: "inicio-chat" })[0][1].lugar, "inicio-chat");
  assert.equal(eventosDeInscripcion({ ...base, lugar: "otra cosa" })[0][1].lugar, undefined);
  assert.equal(eventosDeInscripcion({ ...base, origen: { utm_source: "invitacion", utm_campaign: "clase-14ene" } })[1][1].utm_campaign, "clase-14ene");
});
