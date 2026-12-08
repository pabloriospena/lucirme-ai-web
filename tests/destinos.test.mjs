import { test } from "node:test";
import assert from "node:assert/strict";
import { destinos } from "../src/lib/destinos.ts";

const hrefs = (...a) => destinos(...a).map((d) => d.href);

test("sin equipos ni portal solo queda Mi cuenta", () => {
  assert.deepEqual(hrefs([], [], false), ["/v2/mi-cuenta"]);
});

test("con varios accesos se listan los tres", () => {
  assert.deepEqual(hrefs(["Equipo A"], ["Empresa B"], false), ["/v2/mi-cuenta", "/equipo", "/portal"]);
});

test("por la puerta de empresas no cuenta la cuenta personal", () => {
  assert.deepEqual(hrefs([], ["Empresa B"], true), ["/portal"]);
  assert.deepEqual(hrefs([], [], true), []);
});
