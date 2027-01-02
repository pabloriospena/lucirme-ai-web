// La vitrina en 3 pasos (2 ene 2027). Sin base: lo que se puede comprobar solo con el código.
import test from "node:test";
import assert from "node:assert/strict";
import { enlaceDeCompra, leerNegocio, leerRedes, redDe, textoPost } from "../src/lib/impulsores.ts";

test("dónde te compran acepta un enlace o un número de WhatsApp", () => {
  assert.equal(enlaceDeCompra("300 123 4567"), "https://wa.me/573001234567");
  assert.equal(enlaceDeCompra("+54 9 11 2345-6789"), "https://wa.me/5491123456789");
  assert.equal(enlaceDeCompra("mitienda.co/x"), "https://mitienda.co/x");
  for (const malo of ["123", "http://a.co", "javascript:alert(1)", ""]) assert.equal(enlaceDeCompra(malo), "");
});

test("ya no se pide para quién es", () => {
  const { datos } = leerNegocio({ nombre: "Café", vende: "Café molido", enlace: "3001234567" });
  assert.equal(datos.paraQuien, "");
});

test("se eligen varias redes y LinkedIn solo no alcanza para la historia", () => {
  assert.deepEqual(leerRedes(["linkedin", "instagram", "otra"]), ["instagram", "linkedin"]);
  assert.deepEqual(leerRedes(["linkedin"]), []);
  assert.deepEqual(leerRedes("instagram"), []);
  assert.equal(redDe("https://www.linkedin.com/posts/x"), "linkedin");
});

test("el post lleva el enlace corto del negocio y el corto lleva a la campaña", async () => {
  assert.match(textoPost("abc12345"), /lucirme\.com\/n\/abc12345\./);
  const { GET } = await import("../src/pages/n/[codigo].ts");
  const ir = (codigo) => GET({ params: { codigo }, redirect: (a, s) => [a, s] });
  assert.deepEqual(ir("ABC12345"), ["/?ref=abc12345&utm_source=invitacion&utm_medium=referido&utm_campaign=vitrina", 302]);
  assert.deepEqual(ir("../x"), ["/", 302]);
});
