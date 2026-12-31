import { test } from "node:test";
import assert from "node:assert/strict";
import { calendarioArchivo, calendarioGoogle, rutaListo } from "../src/lib/clase-listo.ts";
import { CLASE } from "../src/data/clase-abierta.ts";

const antes = new Date("2027-01-10T12:00:00Z");

test("solo la clase abierta lleva a la pantalla de los tres pasos", () => {
  assert.equal(rutaListo("claude-14ene", antes), "/clases/listo?evento=claude-14ene");
  assert.equal(rutaListo("otra-sesion", antes), "");
  assert.equal(rutaListo(undefined, antes), "");
  assert.equal(rutaListo("claude-14ene", new Date("2027-01-15T00:00:00Z")), "");
});

test("el calendario pone la clase a las 7 p. m. de Colombia y dura una hora", () => {
  assert.equal(new URL(calendarioGoogle(CLASE)).searchParams.get("dates"), "20270115T000000Z/20270115T010000Z");
  const ics = calendarioArchivo(CLASE, antes);
  assert.match(ics, /DTSTART:20270115T000000Z\r\nDTEND:20270115T010000Z/);
});
