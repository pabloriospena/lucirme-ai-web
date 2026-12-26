// Arriendo al Día sin llaves de IA: fechas, topes, datos ocultos, citas comprobadas, vista parcial, calendario y cobro.
import { test } from "node:test";
import assert from "node:assert/strict";
import { jsPDF } from "jspdf";
import { calcular, calendario, cartaReajuste, corregir, normalizarContrato, puntosARevisar, resumenFechas, salidas, sinDatos, sumarMeses, vistaParcial } from "../src/lib/arriendo/contrato.ts";
import { abrirContrato, leerContrato } from "../src/lib/arriendo/lector.ts";
import { resumenPdf } from "../src/lib/arriendo/pdf.ts";
import { cartaWord } from "../src/lib/arriendo/word.ts";
import { PRECIOS_SERVICIO } from "../src/lib/autoservicio/cobro.ts";
import { ErrorLectura } from "../src/lib/comparador/archivos.ts";

const HOY = "2026-12-24";
const paginas = ["Canon mensual $ 1.500.000. El canon se reajusta con el IPC mas dos puntos.", "El arrendatario entrega un deposito de un canon. Preaviso de tres meses."];
const leido = (extra = {}) => ({
  es_contrato_arrendamiento: true, destino: "vivienda", arrendadores: ["Ana Ejemplo"], arrendatarios: ["Luis Ejemplo"],
  inmueble: { direccion: "Apartamento 301", ciudad: "Medellín" }, fecha_inicio: "2026-04-01", duracion_meses: 12, canon: "1.500.000",
  reajuste: { tipo: "ipc_mas", pagina: 1, cita: "El canon se reajusta con el IPC mas dos puntos." },
  preaviso: { meses: 3, pagina: 2, cita: "Preaviso de tres meses." },
  deposito: { pide: true, pagina: 1, cita: "El arrendatario entrega un deposito de un canon." },
  notificacion: { texto: "no_indica" },
  clausulas: [{ titulo: "Inventada", texto: "No está.", cita: "Multa del cuarenta por ciento" }],
  ...extra,
});

test("fechas: término, límite de aviso y prórrogas", () => {
  const c = normalizarContrato(leido(), paginas);
  const f = calcular(c, HOY);
  assert.equal(f.vence, "2027-03-31");
  assert.equal(f.limite, "2026-12-31");
  assert.equal(f.limitePasado, false);
  assert.equal(f.proximoLimite, "2026-12-31");
  const tarde = calcular(c, "2027-01-05");
  assert.equal(tarde.limitePasado, true);
  assert.equal(tarde.proximoVence, "2028-03-31");
  assert.equal(tarde.proximoLimite, "2027-12-31");
  const prorrogado = calcular({ ...c, inicio: "2022-05-15" }, HOY);
  assert.equal(prorrogado.vence, "2027-05-14");
  assert.equal(prorrogado.prorroga, 4);
  assert.equal(prorrogado.cuatroAnios, true);
  assert.equal(f.cuatroAnios, false);
  assert.equal(sumarMeses("2027-05-31", -3), "2027-02-28");
  assert.equal(calcular({ ...c, inicio: null }, HOY), null);
});

test("reajuste: usa el IPC del año anterior y no inventa el que falta", () => {
  const c = normalizarContrato(leido(), paginas);
  const pendiente = calcular(c, HOY).reajuste;
  assert.deepEqual([pendiente.fecha, pendiente.anioIpc, pendiente.tope, pendiente.nuevo], ["2027-04-01", 2026, null, null]);
  const con = calcular({ ...c, inicio: "2025-04-01" }, "2026-02-01").reajuste;
  assert.deepEqual([con.fecha, con.tope, con.nuevo], ["2026-04-01", 5.1, 1576500]);
  const pactado = calcular({ ...c, inicio: "2025-04-01", reajuste: { tipo: "porcentaje", porcentaje: 3, cita: null } }, "2026-02-01").reajuste;
  assert.equal(pactado.aplica, 3);
  const corregido = calcular(corregir(c, { canonHoy: "1.600.000", canonDesde: "2026-05-01", inicio: "" }), HOY).reajuste;
  assert.deepEqual([corregido.fecha, corregido.base], ["2027-05-01", 1600000]);
});

test("puntos para revisar, salidas y citas que sí están", () => {
  const c = normalizarContrato(leido(), paginas);
  const titulos = puntosARevisar(c).map((p) => p.titulo);
  assert.deepEqual(titulos, ["Pide depósito o garantía en dinero", "El reajuste escrito puede pasar el tope", "No dice cómo se notifican"]);
  assert.equal(c.deposito.cita.pagina, 2);
  assert.equal(c.clausulas.length, 0);
  assert.match(salidas(c, calcular(c, HOY))[2].texto, /4\.500\.000/);
  assert.deepEqual(c.avisos, []);
  assert.match(normalizarContrato(leido({ canon: 1900000 }), paginas).avisos[0], /canon/);
});

test("la vista parcial no deja salir la parte pagada", () => {
  const v = JSON.stringify(vistaParcial(normalizarContrato(leido(), paginas), HOY));
  assert.match(v, /2027-03-31/);
  assert.ok(!v.includes("2026-12-31") && !v.includes("deposito de un canon") && !v.includes("caución"));
});

test("carta, Word y calendario", async () => {
  const c = normalizarContrato(leido(), paginas);
  const f = calcular(c, HOY);
  const carta = cartaReajuste(c, f, HOY).join("\n");
  assert.match(carta, /a partir del 1 de abril de 2027/);
  assert.match(carta, /____ %/);
  assert.equal((await cartaWord(cartaReajuste(c, f, HOY))).subarray(0, 2).toString(), "PK");
  const ics = calendario(c, f, HOY);
  assert.match(ics, /BEGIN:VCALENDAR[\s\S]*DTSTART;VALUE=DATE:20261231[\s\S]*END:VCALENDAR/);
  assert.ok(ics.split("\r\n").every((l) => Buffer.byteLength(l) <= 75));
});

test("oculta cédulas, cuentas, teléfonos y correos sin tocar los valores", () => {
  const t = sinDatos("Luis, identificado con cédula de ciudadanía No. 1.234.567.890, celular 300 123 4567, correo luis@correo.co, cuenta de ahorros número 123-456789-00. Canon $ 1.500.000, fecha 01/04/2026.");
  assert.ok(!/1\.234\.567\.890|300 123|luis@|456789/.test(t), t);
  assert.match(t, /\$ 1\.500\.000, fecha 01\/04\/2026/);
});

test("lee un PDF con la IA simulada y rechaza lo que no es vivienda", async () => {
  const d = new jsPDF();
  ["CONTRATO DE ARRENDAMIENTO DE VIVIENDA URBANA", "Cedula 71.234.567", "Canon mensual $ 1.500.000"].forEach((l, i) => d.text(l, 10, 20 + i * 10));
  const archivo = { nombre: "c.pdf", bytes: new Uint8Array(d.output("arraybuffer")) };
  assert.ok(!(await abrirContrato([{ ...archivo, bytes: archivo.bytes.slice() }]))[0].paginas[0].includes("71.234.567"));
  const antes = [globalThis.fetch, process.env.GROQ_API_KEY, process.env.GEMINI_API_KEY];
  process.env.GROQ_API_KEY = "x";
  delete process.env.GEMINI_API_KEY;
  let enviado = "";
  const responder = (r) => async (_u, o) => { enviado = o.body; return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(r) } }] })); };
  try {
    globalThis.fetch = responder(leido());
    const c = await leerContrato([{ ...archivo, bytes: archivo.bytes.slice() }]);
    assert.equal(c.canon, 1500000);
    assert.ok(!enviado.includes("71.234.567"));
    globalThis.fetch = responder(leido({ destino: "comercial" }));
    await assert.rejects(() => leerContrato([{ ...archivo, bytes: archivo.bytes.slice() }]), /vivienda/);
    await assert.rejects(() => leerContrato([]), ErrorLectura);
  } finally {
    [globalThis.fetch, process.env.GROQ_API_KEY, process.env.GEMINI_API_KEY] = antes;
    for (const k of ["GROQ_API_KEY", "GEMINI_API_KEY"]) if (process.env[k] === "undefined") delete process.env[k];
  }
});

test("el precio propuesto va fijo en el cobro", () => {
  assert.deepEqual(PRECIOS_SERVICIO.arriendo, { uno: 1_990_000 });
});

test("compartir: el mensaje no lleva nombres y el PDF se arma", () => {
  const c = normalizarContrato(leido(), paginas);
  const f = calcular(c, HOY);
  const m = resumenFechas(c, f);
  assert.ok(m.includes("31 de diciembre de 2026") && m.includes("Apartamento 301"));
  assert.equal(/Ana|Luis/.test(m), false);
  assert.equal(resumenPdf(c, f, HOY).subarray(0, 5).toString(), "%PDF-");
});
