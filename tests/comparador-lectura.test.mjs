// Comparador sin llaves de IA: lee PDF, Word y Excel reales, suma en el servidor, revisa las citas contra el archivo
// y la vista parcial no deja salir los totales.
import { test } from "node:test";
import assert from "node:assert/strict";
import { jsPDF } from "jspdf";
import { Document, Packer, Paragraph } from "docx";
import * as XLSX from "xlsx";
import { ErrorLectura, leerArchivos, sinTexto } from "../src/lib/comparador/archivos.ts";
import { armarComparativo, enlacesParaCompartir, vistaParcial } from "../src/lib/comparador/comparativo.ts";
import { compararCotizaciones } from "../src/lib/comparador/lector.ts";

const pdf = (lineas) => {
  const d = new jsPDF();
  lineas.forEach((l, i) => d.text(l, 10, 20 + i * 10));
  return new Uint8Array(d.output("arraybuffer"));
};
const word = async (lineas) =>
  new Uint8Array(await Packer.toBuffer(new Document({ sections: [{ children: lineas.map((l) => new Paragraph(l)) }] })));
const excel = (filas) => {
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet(filas), "Cotizacion");
  return new Uint8Array(XLSX.write(libro, { type: "array", bookType: "xlsx" }));
};

const tres = async () => [
  { nombre: "a.pdf", bytes: pdf(["Cajas Andinas", "1.000 cajas a $ 2.100", "Precios sin IVA. IVA 19 %", "Flete $ 180.000", "Pago del 100 % antes del despacho"]) },
  { nombre: "b.docx", bytes: await word(["Empaques Sol", "1.000 cajas a $ 2.450, IVA incluido", "Flete incluido", "Oferta valida 30 dias"]) },
  { nombre: "c.xlsx", bytes: excel([["Carton Norte"], ["Cajas", 1000, 2200], ["IVA incluido"], ["Flete", 150000]]) },
];

const leido = {
  proveedores: [
    { archivo: 1, proveedor: "Cajas Andinas", items: [{ descripcion: "cajas", cantidad: 1000, precio_unitario: 2100 }], iva: { estado: "se_suma", porcentaje: 19 }, flete: { estado: "se_suma", valor: 180000 } },
    { archivo: 2, proveedor: "Empaques Sol", items: [{ descripcion: "cajas", cantidad: 1000, precio_unitario: 2450 }], iva: { estado: "incluido" }, flete: { estado: "incluido" } },
    { archivo: 3, proveedor: "Carton Norte", items: [{ descripcion: "cajas", cantidad: 1000, precio_unitario: 2200 }], iva: { estado: "incluido" }, flete: { estado: "no_indica" } },
  ],
  alertas: [
    { archivo: 1, titulo: "Piden todo por adelantado", texto: "El pago completo va antes del despacho.", pagina: 3, cita: "Pago del 100 % antes del despacho" },
    { archivo: 2, titulo: "Cita inventada", texto: "No está en el archivo.", pagina: 1, cita: "Se cobra un recargo del 40 por ciento" },
  ],
};

test("lee PDF, Word y Excel y rechaza lo demás", async () => {
  const archivos = await leerArchivos(await tres());
  assert.deepEqual(archivos.map((a) => a.tipo), ["pdf", "word", "excel"]);
  assert.ok(archivos.every((a) => !sinTexto(a)));
  assert.match(archivos[0].paginas[0], /Flete \$ 180\.000/);
  await assert.rejects(() => leerArchivos([archivos[0]]), ErrorLectura);
  await assert.rejects(() => leerArchivos([archivos[0], { nombre: "nota.txt", bytes: new TextEncoder().encode("hola") }]), /No podemos leer nota\.txt/);
});

test("suma en el servidor, deja por fuera lo que no indica y quita las citas que no están", async () => {
  const c = armarComparativo(leido, await leerArchivos(await tres()));
  const fila = (n) => c.filas.find((f) => f.concepto === n).valores;
  assert.deepEqual(fila("Total de la compra"), ["$ 2.679.000", "$ 2.450.000", "$ 2.200.000, falta sumar lo que no indica"]);
  assert.match(c.resumen, /Empaques Sol, \$ 2\.450\.000\. Son \$ 229\.000 menos que Cajas Andinas/);
  assert.match(c.resumen, /pide el dato que falta a Carton Norte/);
  assert.deepEqual(c.alertas.map((a) => [a.titulo, a.fuente]), [["Piden todo por adelantado", "Cajas Andinas, página 1"]]);
  assert.deepEqual(c.avisos, []);

  const parcial = JSON.stringify(vistaParcial(c));
  assert.ok(!parcial.includes("2.679.000") && !parcial.includes("Son $") && !parcial.includes("antes del despacho"));
  assert.match(parcial, /Total de la compra/);
});

test("avisa cuando una cifra no está en la cotización y no arma nada con un solo proveedor", async () => {
  const archivos = await leerArchivos(await tres());
  const otro = structuredClone(leido);
  otro.proveedores[0].items[0].precio_unitario = 999;
  assert.match(armarComparativo(otro, archivos).avisos[0], /Cajas Andinas/);
  assert.equal(armarComparativo({ proveedores: [leido.proveedores[0]] }, archivos), null);
});

test("entiende números escritos como texto y no cita página cuando no hay dato", async () => {
  const otro = structuredClone(leido);
  otro.proveedores[0].flete = { estado: "se_suma", valor: "180.000" };
  otro.proveedores[0].items[0].precio_unitario = "$ 2.100";
  otro.proveedores[0].garantia = { texto: "no_indica", pagina: 1 };
  const c = armarComparativo(otro, await leerArchivos(await tres()));
  const fila = (n) => c.filas.find((f) => f.concepto === n);
  assert.equal(fila("Total de la compra").valores[0], "$ 2.679.000");
  assert.equal(fila("Garantía").valores[0], "No indica");
  assert.equal(fila("Garantía").fuentes[0], null);
});

test("sin llave de IA responde con un mensaje que se puede mostrar", async () => {
  const antes = { g: process.env.GEMINI_API_KEY, q: process.env.GROQ_API_KEY };
  delete process.env.GEMINI_API_KEY;
  delete process.env.GROQ_API_KEY;
  try {
    await assert.rejects(async () => compararCotizaciones(await tres(), "1.000 cajas"), ErrorLectura);
  } finally {
    if (antes.g) process.env.GEMINI_API_KEY = antes.g;
    if (antes.q) process.env.GROQ_API_KEY = antes.q;
  }
});

test("arma el resumen para enviar por WhatsApp o correo con los totales y lo que hay que revisar", async () => {
  const c = armarComparativo(leido, await leerArchivos(await tres()));
  const { whatsapp, correo } = enlacesParaCompartir(c, "1.000 cajas & cintas");
  const texto = new URL(whatsapp).searchParams.get("text");
  assert.match(texto, /^Comparativo de cotizaciones: 1\.000 cajas & cintas\n/);
  assert.ok(texto.includes(c.resumen));
  assert.match(texto, /- Cajas Andinas: \$ 2\.679\.000\n- Empaques Sol: \$ 2\.450\.000\n- Carton Norte: \$ 2\.200\.000, falta sumar lo que no indica/);
  assert.match(texto, /- Piden todo por adelantado/);
  assert.ok(correo.startsWith("mailto:?subject=Comparativo%20de%20cotizaciones%3A%201.000%20cajas%20%26%20cintas&body="));
  assert.equal(decodeURIComponent(correo.split("&body=")[1]), texto.replace(/\n/g, "\r\n"));
});
