import { test } from "node:test";
import assert from "node:assert/strict";
import { LABORATORIOS } from "../src/data/laboratorios.ts";
import { RECURSOS } from "../src/data/recursos.ts";

test("la Guía de uso de cada laboratorio apunta a un paso que existe", () => {
  const urls = new Set(RECURSOS.map((r) => r.url));
  for (const l of LABORATORIOS.filter((l) => l.guia.url.startsWith("/camino/"))) assert.ok(urls.has(l.guia.url), `${l.slug}: ${l.guia.url}`);
});
