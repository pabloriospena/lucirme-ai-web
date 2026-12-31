// Camino completo en pago único (Reglas sección 3, 21 dic 2026) y el interruptor de venta.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { entregable, soloPremium } from "../src/data/en-venta.ts";
import { CAMINOS_PAGO, caminoPagoDe, extrasDe } from "../src/data/caminos-pago.ts";
import { PRECIOS } from "../src/data/precios.ts";
import { aplicarEvento, aplicarComprasPendientes, contenidoDePago } from "../src/lib/pagos/accesos.ts";
import { opcionesDeCobro } from "../src/lib/pagos/cobro.ts";
import { PRODUCTOS } from "../src/lib/pagos/productos.ts";

const enEntorno = (valor, fn) => {
  const antes = process.env.VERCEL_ENV;
  process.env.VERCEL_ENV = valor;
  try { return fn(); } finally { if (antes === undefined) delete process.env.VERCEL_ENV; else process.env.VERCEL_ENV = antes; }
};

const base = async () => {
  const pg = new PGlite();
  for (const f of readdirSync("db").filter((f) => f.endsWith(".sql")).sort()) {
    await pg.exec(readFileSync(`db/${f}`, "utf8").replace(/create extension[^;]*;/gi, ""));
  }
  return async (partes, ...valores) => (await pg.query(partes.reduce((t, p, i) => t + "$" + i + p), valores)).rows;
};

const abiertos = async (db, id) =>
  (await db`select contenido_slug from derechos where usuario_id = ${id} and (hasta is null or hasta > now()) order by contenido_slug`).map((f) => f.contenido_slug);

test("en producción solo sale a la venta lo que tiene contenido y en vista previa se ve todo", () => {
  enEntorno("production", () => {
    assert.equal(entregable("kit-evidencia"), true);
    assert.equal(entregable("bot-presentaciones"), true);
    assert.equal(entregable("plan-carrera-8-semanas"), true);
    assert.equal(entregable("proyectos-listos"), true);
    assert.equal(soloPremium("proyectos-listos") && soloPremium("cifras-con-ia"), true, "solo de Premium, sin venta suelta");
    assert.equal(soloPremium("curso-presentaciones"), true, "el curso se abre solo con Premium");
    const enVenta = CAMINOS_PAGO.filter((c) => caminoPagoDe(c.camino)).map((c) => c.camino).sort();
    assert.deepEqual(enVenta, ["carrera-profesional", "imagenes-y-videos", "presentaciones", "product-management"]);
  });
  enEntorno("preview", () => {
    assert.equal(soloPremium("curso-presentaciones"), true);
    for (const c of CAMINOS_PAGO) assert.ok(caminoPagoDe(c.camino), c.camino);
  });
});

test("los precios del camino completo son los de Reglas", () => {
  for (const c of CAMINOS_PAGO.filter((c) => !["bot-presentaciones", "ebook-pm"].includes(c.producto))) {
    assert.equal(PRECIOS[c.producto].valor, 5, c.producto);
  }
  assert.equal(PRECIOS["ebook-pm"].valor, 17);
});

test("cada contenido de un camino entra en Premium y cada producto tiene su cobro en Wompi", () => {
  const premium = new Set(contenidoDePago().map((c) => c.slug));
  for (const c of CAMINOS_PAGO) {
    assert.ok(PRODUCTOS.wompi[c.producto], c.producto);
    for (const i of c.incluye) assert.ok(premium.has(i.slug), i.slug);
  }
});

test("un solo pago abre todo lo del camino, y la devolución lo cierra", async () => {
  const db = await base();
  const [{ id }] = await db`insert into usuarios (clerk_user_id, email) values ('ana', 'ana@x.co') returning id`;
  const evento = { tipo: "aprobada", transaccion: "t1", email: "ana@x.co", productoId: "ebook-pm" };
  assert.equal(await aplicarEvento(db, "wompi", evento, PRODUCTOS.wompi["ebook-pm"]), "desbloqueado");
  assert.deepEqual(await abiertos(db, id), ["ebook-pm", "ruta-product-paso-0"]);
  await aplicarEvento(db, "wompi", { ...evento, tipo: "revertida" }, PRODUCTOS.wompi["ebook-pm"]);
  assert.deepEqual(await abiertos(db, id), []);
});

test("quien paga antes de crear su cuenta recibe también el camino completo", async () => {
  const db = await base();
  await aplicarEvento(db, "wompi", { tipo: "aprobada", transaccion: "t2", email: "luz@x.co", productoId: "atajos-ia" }, PRODUCTOS.wompi["atajos-ia"]);
  const [{ id }] = await db`insert into usuarios (clerk_user_id, email) values ('luz', 'luz@x.co') returning id`;
  await aplicarComprasPendientes(db, id, "luz@x.co");
  assert.deepEqual(await abiertos(db, id), ["atajos-ia", "guia-notebooklm"]);
  assert.deepEqual(extrasDe("atajos-visuales"), []);
});

test("Polar no se ofrece para un producto sin id, porque cobraría sin abrir nada", () => {
  const antes = process.env.POLAR_ENLACES;
  process.env.POLAR_ENLACES = JSON.stringify({ "guia-notebooklm": "https://buy.polar.sh/x", "kit-evidencia": "https://buy.polar.sh/y" });
  try {
    assert.deepEqual(opcionesDeCobro("guia-notebooklm"), []);
    assert.deepEqual(opcionesDeCobro("kit-evidencia").map((o) => o.id), ["polar"]);
  } finally {
    if (antes === undefined) delete process.env.POLAR_ENLACES; else process.env.POLAR_ENLACES = antes;
  }
});
