// Servicios que funcionan solos: pago suelto y plan por Wompi, apertura con puntos, devoluciones y vista parcial. Contra PGlite.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { leerSaldo } from "../src/lib/puntos.ts";
import { aplicarPagoServicio, esReferenciaServicio, urlCobroServicio, verificarPagoServicio } from "../src/lib/autoservicio/cobro.ts";
import { abrirConPuntos, abrirConSaldo, abrirGratis, actualizarResultado, estadoCuenta, generadosHoy, gratisUsados, guardarResultado, leerResultado } from "../src/lib/autoservicio/resultados.ts";
import { CANJE_PROPUESTA } from "../src/lib/propuesta-canje.ts";
import { normalizar, vistaParcial } from "../src/lib/propuesta/propuesta.ts";
import { documentoWord, normalizarMarca } from "../src/lib/propuesta/word.ts";

process.env.WOMPI_LLAVE_PUBLICA = "pub_test_abc";
process.env.WOMPI_SECRETO_INTEGRIDAD = "secreto";

const base = async () => {
  const pg = new PGlite();
  for (const f of readdirSync("db").filter((f) => f.endsWith(".sql")).sort()) {
    await pg.exec(readFileSync(`db/${f}`, "utf8").replace(/create extension[^;]*;/gi, ""));
  }
  const db = async (partes, ...valores) => (await pg.query(partes.reduce((t, p, i) => t + "$" + i + p), valores)).rows;
  let n = 0;
  const letras = (k) => { let t = ""; k += 27; while (k > 0) { t = String.fromCharCode(97 + (k % 26)) + t; k = Math.floor(k / 26); } return t; };
  const usuario = async (clerkUserId) => ({
    clerkUserId,
    id: (await db`insert into usuarios (clerk_user_id, email) values (${clerkUserId}, ${`${letras(n++)}@correo.co`}) returning id`)[0].id,
  });
  const invitar = async (aliado, cuantos) => {
    for (let i = 0; i < cuantos; i++) {
      const otro = await usuario(`${aliado.clerkUserId}_i${n}`);
      await db`update usuarios set created_at = now() - interval '20 days' where id = ${otro.id}`;
      await db`insert into referidos (aliado_id, referido_id, created_at) values (${aliado.id}, ${otro.id}, now() - interval '20 days')`;
      await db`insert into avance_eventos (usuario_id, clave, tipo, slug, dia, puntos, created_at) values (${otro.id}, 'paso:a', 'paso', 'a', current_date, 10, now() - interval '9 days')`;
      await db`insert into avance_eventos (usuario_id, clave, tipo, slug, dia, puntos, created_at) values (${otro.id}, 'prompt:1', 'prompt', null, current_date, 5, now() - interval '8 days')`;
    }
  };
  return { db, usuario, invitar };
};

const propuesta = normalizar({ titulo: "Página con menú", incluye: ["Menú", "Botón", "Secreto"], no_incluye: ["Fotos"], cronograma: [{ etapa: "Semana 1", que: "Textos" }], mensaje: "Hola" });
const tx = (url, extra = {}) => ({ id: "1-abc-1", status: "APPROVED", currency: "COP", reference: new URL(url).searchParams.get("reference"), amount_in_cents: Number(new URL(url).searchParams.get("amount-in-cents")), ...extra });
const cobro = (usuarioId, tipo, resultadoId) => urlCobroServicio({ servicio: "propuesta", tipo, usuarioId, resultadoId, email: "a@b.co", volver: "https://lucirme.com/propuesta-express/crear" });

test("antes de pagar solo sale una parte y el valor sin precio queda por definir", () => {
  assert.equal(propuesta.valor, "Por definir");
  const v = vistaParcial(propuesta);
  assert.equal(JSON.stringify(v).includes("Secreto"), false);
  assert.equal(JSON.stringify(v).includes("Fotos"), false);
  assert.deepEqual(v.faltan, { incluye: 1, no_incluye: 1, cronograma: 1, por_confirmar: 0 });
  assert.equal(normalizar({ titulo: "x", incluye: [] }), null);
});

test("un pago aprobado abre esa propuesta una sola vez y la devolución la cierra", async () => {
  const { db, usuario } = await base();
  const ana = await usuario("ana");
  const id = await guardarResultado(db, ana.id, "propuesta", propuesta.titulo, propuesta);
  assert.equal(await generadosHoy(db, ana.id, "propuesta"), 1);
  assert.equal(await actualizarResultado(db, ana.id, "propuesta", id, "otra", propuesta), false);
  assert.equal(await abrirConSaldo(db, ana.id, "propuesta", id), "sin-saldo");
  const url = cobro(ana.id, "uno", id);
  const u = new URL(url);
  assert.equal(u.searchParams.get("amount-in-cents"), "3200000");
  assert.equal(u.searchParams.get("signature:integrity"), createHash("sha256").update(`${u.searchParams.get("reference")}3200000COPsecreto`).digest("hex"));
  assert.ok(esReferenciaServicio(u.searchParams.get("reference")));
  assert.equal((await aplicarPagoServicio(db, tx(url, { amount_in_cents: 100 }))).estado, "monto-distinto");
  assert.equal((await aplicarPagoServicio(db, tx(url, { status: "DECLINED" }))).estado, "sin-aprobar");
  assert.equal((await aplicarPagoServicio(db, tx(url))).estado, "aplicado");
  assert.equal((await aplicarPagoServicio(db, tx(url))).estado, "repetido");
  assert.equal((await leerResultado(db, ana.id, "propuesta", id)).desbloqueado_por, "pago");
  assert.equal((await estadoCuenta(db, ana.id, "propuesta")).creditos, 0);
  assert.equal(await actualizarResultado(db, ana.id, "propuesta", id, "otra", propuesta), true);
  assert.equal((await aplicarPagoServicio(db, tx(url, { status: "VOIDED" }))).estado, "revertido");
  assert.equal((await leerResultado(db, ana.id, "propuesta", id)).desbloqueado_por, null);
});

test("un pago suelto sin propuesta queda como saldo y otra persona no lo usa", async () => {
  const { db, usuario } = await base();
  const ana = await usuario("ana"), leo = await usuario("leo");
  await aplicarPagoServicio(db, tx(cobro(ana.id, "uno")));
  assert.equal((await estadoCuenta(db, ana.id, "propuesta")).creditos, 1);
  const deLeo = await guardarResultado(db, leo.id, "propuesta", "x", propuesta);
  assert.equal(await abrirConSaldo(db, leo.id, "propuesta", deLeo), "sin-saldo");
  assert.equal(await abrirConSaldo(db, ana.id, "propuesta", deLeo), "no-existe");
  const id = await guardarResultado(db, ana.id, "propuesta", "x", propuesta);
  assert.equal(await abrirConSaldo(db, ana.id, "propuesta", id), "abierto");
  assert.equal(await abrirConSaldo(db, ana.id, "propuesta", id), "ya-abierto");
  assert.equal((await estadoCuenta(db, ana.id, "propuesta")).creditos, 0);
});

test("el mes de plan abre sin pago suelto y se consulta al volver de Wompi", async () => {
  const { db, usuario } = await base();
  const ana = await usuario("ana");
  const id = await guardarResultado(db, ana.id, "propuesta", "x", propuesta);
  const url = cobro(ana.id, "mes");
  const pedir = async (u) => { assert.equal(u, "https://sandbox.wompi.co/v1/transactions/1-abc-1"); return { ok: true, json: async () => ({ data: tx(url) }) }; };
  assert.equal((await verificarPagoServicio(db, "1-abc-1", pedir)).estado, "aplicado");
  assert.equal((await verificarPagoServicio(db, "../x", pedir)).estado, "ajena");
  const cuenta = await estadoCuenta(db, ana.id, "propuesta");
  assert.ok(cuenta.planHasta > new Date());
  assert.equal(cuenta.quedanPlan, 30);
  assert.equal(await abrirConSaldo(db, ana.id, "propuesta", id), "abierto");
  assert.equal((await estadoCuenta(db, ana.id, "propuesta")).quedanPlan, 29);
});

test("con puntos abre una vez, y sin saldo no abre", async () => {
  const { db, usuario, invitar } = await base();
  const ana = await usuario("ana");
  await invitar(ana, 12);
  const id = await guardarResultado(db, ana.id, "propuesta", "x", propuesta);
  assert.equal(await abrirConPuntos(db, ana, "propuesta", id, CANJE_PROPUESTA), "abierto");
  assert.equal(await abrirConPuntos(db, ana, "propuesta", id, CANJE_PROPUESTA), "ya-abierto");
  assert.equal((await leerSaldo(db, "ana")).total, 200);
  const otra = await guardarResultado(db, ana.id, "propuesta", "y", propuesta);
  assert.equal(await abrirConPuntos(db, ana, "propuesta", otra, CANJE_PROPUESTA), "sin-saldo");
});

test("el documento de Word sale con la marca de la persona y sin logo inválido", async () => {
  const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  assert.equal(normalizarMarca({ logo: "javascript:alert(1)" }).logo, "");
  const doc = await documentoWord(propuesta, normalizarMarca({ nombre: "Estudio Uno", contacto: "uno@correo.co", logo: png }));
  assert.equal(doc.subarray(0, 2).toString(), "PK");
});

test("gratis: cada cuenta abre 3, borrar no devuelve el cupo y el cuarto queda cerrado", async () => {
  const { db, usuario } = await base();
  const u = await usuario("g1");
  const nuevo = () => guardarResultado(db, u.id, "arriendo", "Contrato", {});
  const ids = [await nuevo(), await nuevo(), await nuevo(), await nuevo()];
  assert.equal(await abrirGratis(db, u.id, "arriendo", ids[0], 3), "abierto");
  assert.equal(await abrirGratis(db, u.id, "arriendo", ids[0], 3), "ya-abierto");
  assert.equal(await gratisUsados(db, u.id, "arriendo"), 1);
  await db`delete from servicio_resultados where id = ${ids[0]}`;
  assert.equal(await abrirGratis(db, u.id, "arriendo", ids[1], 3), "abierto");
  assert.equal(await abrirGratis(db, u.id, "arriendo", ids[2], 3), "abierto");
  assert.equal(await abrirGratis(db, u.id, "arriendo", ids[3], 3), "sin-saldo");
  assert.equal(await gratisUsados(db, u.id, "arriendo"), 3);
  assert.equal((await leerResultado(db, u.id, "arriendo", ids[3])).desbloqueado_por, null);
  // Los gratis no cuentan como pagos sin usar ni como plata recibida.
  assert.equal((await estadoCuenta(db, u.id, "arriendo")).creditos, 0);
  assert.equal((await db`select coalesce(sum(centavos), 0)::int as n from servicio_pagos`)[0].n, 0);
  const otra = await usuario("g2");
  assert.equal(await abrirGratis(db, otra.id, "arriendo", ids[3], 3), "no-existe");
});
