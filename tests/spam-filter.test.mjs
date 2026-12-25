import { test } from "node:test";
import assert from "node:assert/strict";
import { isLikelySpam } from "../src/lib/spam-filter.ts";

const con = (empresa, mas = {}) => isLikelySpam({ email: "ana@empresa.co", name: "Ana Ruiz", empresa, ...mas });

test("los nombres pegados de empresas pasan el filtro", () => {
  for (const e of ["AgroDelCampo", "LuciRMeAiSas", "ConstruAndesSAS", "DistriHogarPlus", "Prueba"]) assert.equal(con(e), false, e);
});

test("las cadenas al azar, los correos de prueba y el campo trampa siguen marcados", () => {
  assert.equal(con("xKjQwPzLmNoRt"), true);
  assert.equal(con("qHtZkVpBwNxM"), true);
  assert.equal(con("Prueba", { email: "prueba@prueba.com" }), true);
  assert.equal(con("Prueba", { name: "asdfghjk" }), true);
  assert.equal(con("Prueba", { honeypot: "http://x.co" }), true);
});
