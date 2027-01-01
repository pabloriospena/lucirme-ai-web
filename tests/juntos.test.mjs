import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LARGO_PEDIDO, limpiarPedido } from "../src/lib/juntos.ts";
import { AUTORIZACION } from "../src/data/autorizacion.ts";
import { enlaceInvitar } from "../src/lib/invitacion-resultado.ts";

const pagina = readFileSync(new URL("../src/pages/comunidad.astro", import.meta.url), "utf8");

test("el pedido queda en una sola línea y con tope", () => {
  assert.equal(limpiarPedido("  Informes\n con   IA "), "Informes con IA");
  assert.equal(limpiarPedido("a".repeat(500)).length, LARGO_PEDIDO);
  assert.equal(limpiarPedido(undefined), "");
  assert.equal(limpiarPedido("   "), "");
});

test("la caja pide autorización y la invitación lleva a Hagámoslo juntos", () => {
  assert.ok(AUTORIZACION.pedidoAprender.includes("lo que pido aprender"));
  assert.equal(enlaceInvitar("https://lucirme.com", "/comunidad", "juntos", "abc123"),
    "https://lucirme.com/comunidad?ref=abc123&utm_source=invitacion&utm_medium=referido&utm_campaign=juntos");
});

test("la página mide cada acción y no habla de borradores", () => {
  for (const e of ["juntos_visto", "juntos_pedir_tocado", "juntos_pedido_enviado", "juntos_invitar_tocado", "juntos_puntos_tocado", "juntos_proyecto_tocado"]) {
    assert.ok(pagina.includes(e), e);
  }
  assert.ok(!/borrador/i.test(pagina));
});

test("los puntos no se presentan como plata y comprar cosas reales va como meta", () => {
  assert.ok(pagina.includes("No son plata, no se compran, no se cambian por dinero y no vencen."));
  assert.ok(pagina.includes("La meta, todavía no se puede"));
  assert.ok(pagina.includes("por sí solo no suma"));
});
