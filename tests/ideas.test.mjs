// Ideas de proyectos: lo que valida el formulario de filtro y los borradores de correo. Sin base ni dependencias.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ACUERDO, borradorCorreo, enlaceCorreo, enlaceSeguro, IDEAS_EJEMPLO, leerIdea, PRECIO, esReto, leerReto, retoAbierto, EJEMPLOS_RETO } from "../src/lib/ideas.ts";

const formulario = (extra = {}) => new Map(Object.entries({
  nombre: "Marta Ruiz", correo: "Marta@Cafe.co", titulo: "Turnos por WhatsApp", problema: "Se cruzan las citas.",
  quien: "Mis clientas.", hoy: "Un cuaderno.", etapa: "manual", plazo: "mes", presupuesto: "depende", autorizo: "on", ...extra,
}));

test("un formulario completo pasa y el correo queda en minúsculas", () => {
  const r = leerIdea(formulario({ enlace: "cafe.co/turnos", whatsapp: " 300 " }));
  assert.equal(r.bien, true);
  assert.equal(r.correo, "marta@cafe.co");
  assert.equal(r.datos.enlace, "https://cafe.co/turnos");
  assert.equal(r.datos.whatsapp, "300");
  assert.equal("empresa" in r.datos, false);
});

test("sin casilla, sin respuestas o con una opción inventada no pasa", () => {
  const r = leerIdea(formulario({ autorizo: "", problema: "  ", etapa: "toString", correo: "a@b.co?cc=x@y.co" }));
  assert.equal(r.bien, false);
  assert.deepEqual(Object.keys(r.errores).sort(), ["autorizo", "correo", "etapa", "problema"]);
});

test("los enlaces solo aceptan https", () => {
  for (const malo of ["javascript:alert(1)", "http://cafe.co", "https://usuario:clave@cafe.co", "no es enlace", "data:text/html,x"]) {
    assert.equal(enlaceSeguro(malo), undefined, malo);
  }
  assert.equal(enlaceSeguro("https://demo.vercel.app/x"), "https://demo.vercel.app/x");
});

test("cada estado tiene su borrador y una idea nueva no tiene ninguno", () => {
  const [nueva, aprobada] = IDEAS_EJEMPLO;
  assert.equal(enlaceCorreo(nueva), undefined);
  assert.match(borradorCorreo(aprobada).cuerpo, /^Hola, Julián\./);
  assert.equal(borradorCorreo({ ...aprobada, estado: "prototipo" }), undefined);
  assert.match(borradorCorreo({ ...aprobada, estado: "prototipo", prototipo_url: "https://demo.co/" }).cuerpo, /https:\/\/demo\.co\//);
  assert.ok(enlaceCorreo({ ...nueva, estado: "rechazada" }).startsWith("mailto:marta@ejemplo.com?subject="));
});

test("solo la aprobación dice el precio y ya no hay parte de las ventas", () => {
  const [, aprobada] = IDEAS_EJEMPLO;
  assert.ok(borradorCorreo(aprobada).cuerpo.includes(PRECIO));
  for (const estado of ["rechazada", "prototipo"]) {
    assert.equal(borradorCorreo({ ...aprobada, estado, prototipo_url: "https://demo.co/" }).cuerpo.includes("500.000"), false);
  }
  assert.equal(`${ACUERDO} ${PRECIO}`.includes("10%"), false);
});

test("el reto pide WhatsApp y cómo venderla, y queda marcado", () => {
  const completo = { nombre: "Sara", correo: "Sara@Gym.co", whatsapp: "300 123 4567", titulo: "Cobros", problema: "Nadie cobra.", quien: "Gimnasios.", venta: "Visitando.", pago: "30.000", autorizo: "on" };
  const r = leerReto(new Map(Object.entries(completo)));
  assert.equal(r.bien, true);
  assert.equal(r.datos.tipo, "reto");
  assert.equal(esReto(r.datos), true);
  const mal = leerReto(new Map(Object.entries({ ...completo, whatsapp: "no", pago: " ", autorizo: "" })));
  assert.deepEqual(Object.keys(mal.errores).sort(), ["autorizo", "pago", "whatsapp"]);
});

test("los correos del reto no dicen precio y el reto cierra al terminar el 31", () => {
  const reto = IDEAS_EJEMPLO.find((i) => esReto(i.datos));
  assert.ok(borradorCorreo({ ...reto, estado: "aprobada" }).cuerpo.includes("40%"));
  assert.equal(EJEMPLOS_RETO.some((e) => /al.?peso|caja/i.test(`${e.ruta} ${e.nombre}`)), false);
  for (const estado of ["aprobada", "rechazada", "prototipo"]) {
    const { cuerpo } = borradorCorreo({ ...reto, estado, prototipo_url: "https://demo.co/" });
    assert.equal(/500\.000|\$|COP/.test(cuerpo), false, estado);
  }
  assert.equal(retoAbierto(Date.parse("2026-12-31T23:59:00-05:00")), true);
  assert.equal(retoAbierto(Date.parse("2027-01-01T00:00:00-05:00")), false);
});
