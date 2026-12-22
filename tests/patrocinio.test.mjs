// Patrocinio en Descubre: la solicitud, el borrador, el formulario de la marca, los 10 cupos con puntos, el premio y el
// informe. Contra PGlite con todas las migraciones.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { textoPremio } from "../src/data/pruebas.ts";
import { enlaceDeRed, leerPreguntas } from "../src/lib/preguntas.ts";
import * as P from "../src/lib/pruebas.ts";
import * as S from "../src/lib/patrocinios.ts";

const base = async () => {
  const pg = new PGlite();
  for (const f of readdirSync("db").filter((f) => f.endsWith(".sql")).sort()) {
    await pg.exec(readFileSync(`db/${f}`, "utf8").replace(/create extension[^;]*;/gi, ""));
  }
  await pg.exec(readFileSync("db/031_patrocinios.sql", "utf8")); // se puede correr dos veces
  const db = async (partes, ...valores) => (await pg.query(partes.reduce((t, p, i) => t + "$" + i + p), valores)).rows;
  let n = 0;
  const usuario = async () => {
    const letra = String.fromCharCode(97 + n++);
    return (await db`insert into usuarios (clerk_user_id, email) values (${`u_${letra}`}, ${`${letra}@correo.co`}) returning id`)[0].id;
  };
  return { db, usuario };
};

const formulario = (extra = {}) => new Map(Object.entries({
  contacto: "Marta Ruiz", correo: "Marta@cafe.co", marca: "Café Ruiz", linea: "Pide tu café por WhatsApp.", enlace: "https://cafe.co/pedido",
  pasos: "Abre el menú.\nHaz un pedido de prueba.", minutos: "4", total: "10", premio: "5", ganadores: "5", forma: "primeras",
  instagram: "@cafe.ruiz", tiktok: "", web: "300 123 4567", autorizo: "on",
  q0_texto: "¿Cómo lo describirías?", q0_tipo: "corta",
  q1_texto: "¿Qué pediste?", q1_tipo: "multiple", q1_opciones: "Café\nPan\nJugo",
  q2_texto: "¿Qué te dice esta foto?", q2_tipo: "unica", q2_opciones: "Rico\nNada", q2_imagen: "https://cafe.co/foto.jpg",
  q3_texto: "¿Qué cambiarías?", q3_tipo: "larga",
  ...extra,
}));

// Como un FormData: get y getAll.
const campos = (o) => ({ get: (n) => [].concat(o[n] ?? [null])[0], getAll: (n) => [].concat(o[n] ?? []) });
const contestar = (quien, extra = {}) => campos({
  logrado: "si", nota: "5", propia0: `Rápido ${quien}`, propia1: ["Pan", "Café"], propia2: "Rico",
  propia3: `Yo ${quien} cambiaría el orden del menú para ver primero lo que más se pide cada mañana.`, ...extra,
});

test("la solicitud valida mínimo, premio, redes y preguntas", () => {
  const bien = S.leerSolicitud(formulario());
  assert.equal(bien.bien, true, JSON.stringify(bien.errores));
  assert.equal(bien.correo, "marta@cafe.co");
  assert.deepEqual(bien.datos.redes, { instagram: "https://www.instagram.com/cafe.ruiz/", web: "https://wa.me/573001234567" });
  assert.equal(bien.datos.preguntas.length, 4);
  assert.equal(textoPremio(bien.datos), "5 personas reciben 1 USD cada una");
  const errores = (x) => Object.keys(S.leerSolicitud(formulario(x)).errores);
  assert.deepEqual(errores({ total: "9" }), ["total", "premio"]);
  assert.deepEqual(errores({ premio: "6" }), ["premio"]);
  assert.deepEqual(errores({ ganadores: "6" }), ["ganadores"]);
  assert.deepEqual(errores({ forma: "sorteo" }), ["forma"]);
  assert.deepEqual(errores({ instagram: "https://otro.co/x" }), ["instagram"]);
  assert.deepEqual(errores({ q1_opciones: "Café" }), ["preguntas"]);
  assert.deepEqual(errores({ q2_imagen: "http://cafe.co/foto.jpg" }), ["preguntas"]);
  assert.equal(S.leerSolicitud(formulario({ premio: "0", ganadores: "" })).bien, true);
  assert.equal(enlaceDeRed("tiktok", "https://www.tiktok.com/@cafe"), "https://www.tiktok.com/@cafe");
  assert.equal(enlaceDeRed("web", "javascript:alert(1)"), "");
  assert.equal(leerPreguntas(new Map([["q0_texto", "a"], ["q0_tipo", "larga"]]), 3).preguntas.length, 1);
});

test("el borrador pagado da puntos a 10, recibe más respuestas sin puntos y premia a las primeras", async () => {
  const { db, usuario } = await base();
  const s = S.leerSolicitud(formulario());
  const id = await S.guardarSolicitud(db, s);
  const [pendiente] = await S.solicitudesPendientes(db);
  assert.equal(pendiente.datos.marca, "Café Ruiz");
  const r = await S.crearBorrador(db, id, false);
  assert.equal(r.ok, true, r.error);
  assert.equal((await S.crearBorrador(db, id, false)).ok, false);
  assert.equal((await S.solicitudesPendientes(db)).length, 0);
  let [p] = await P.listarPruebas(db);
  assert.deepEqual([p.estado, p.tipo, p.cupo, p.formulario, p.premioUsd, p.premioGanadores, p.preguntas.length], ["borrador", "patrocinado", 10, "propio", 5, 5, 4]);
  assert.match(p.codigo, /^LR-[A-Z2-9]{6}$/);
  await db`update pruebas set estado = 'abierto' where id = ${p.id}`;
  [p] = await P.listarPruebas(db);

  const resultados = [];
  for (let i = 0; i < 11; i++) {
    const u = await usuario();
    const leido = P.leerRespuestas(contestar(`persona ${"abcdefghijk"[i]}`, { codigo: p.codigo }), p);
    assert.equal(leido.bien, true, JSON.stringify(leido.errores));
    await P.empezar(db, p.id, u, "La última vez pedí por teléfono y me demoré mucho en la mañana.");
    await db`update prueba_inicios set empezada_at = now() - interval '5 minutes' where usuario_id = ${u}`;
    resultados.push(await P.enviar(db, { prueba: p, usuarioId: u, nombre: `P${i}`, respuestas: leido.respuestas, nota: leido.nota }));
    await db`update prueba_respuestas set enviada_at = now() - make_interval(mins => ${60 - i}) where usuario_id = ${u}`;
  }
  assert.equal(resultados.filter((x) => x === "ganados").length, 10, resultados.join());
  assert.equal(resultados[10], "sin-cupo");

  const lista = await P.respuestasDe(db, p.id);
  assert.deepEqual(P.primerasGanadoras(lista, p.premioGanadores).map((x) => x.nombre), ["P0", "P1", "P2", "P3", "P4"]);
  const texto = P.comoTexto(p, lista);
  assert.match(texto, /¿Qué pediste\? Café, Pan/);
  assert.doesNotMatch(texto, /correo\.co|P0\b|Si mañana desaparece/);
  const informe = P.informeDeEmpresa(p, lista, 0);
  assert.match(informe, /¿Qué pediste\? Café 11, Pan 11, Jugo 0\./);
  assert.match(informe, /¿Qué te dice esta foto\? Rico 11, Nada 0\./);
  assert.doesNotMatch(informe, /Si mañana desaparece/);
});

test("el formulario de la marca exige sus preguntas y el código, sin las fijas abiertas", async () => {
  const { db } = await base();
  const r = await S.crearBorrador(db, await S.guardarSolicitud(db, S.leerSolicitud(formulario())), true);
  assert.equal(r.ok, true, r.error);
  const [p] = await P.listarPruebas(db);
  assert.deepEqual([p.cupo, p.premioUsd], [30, 0]);
  const vacio = P.leerRespuestas(campos({ logrado: "si", nota: "4", codigo: p.codigo }), p);
  assert.deepEqual(Object.keys(vacio.errores), ["propia0", "propia1", "propia2", "propia3"]);
  const falsa = P.leerRespuestas(contestar("x", { codigo: p.codigo, propia1: ["Otra"], propia2: "Otra" }), p);
  assert.deepEqual(Object.keys(falsa.errores), ["propia1", "propia2"]);
});

test("descartar una solicitud la saca de la lista, y ningún proyecto queda en /descubre/patrocinar", async () => {
  const { db } = await base();
  const id = await S.guardarSolicitud(db, S.leerSolicitud(formulario()));
  assert.equal(await S.descartar(db, id), true);
  assert.equal(await S.descartar(db, id), false);
  assert.equal((await S.solicitudesPendientes(db)).length, 0);
  const r = await P.guardarPrueba(db, new Map(Object.entries({ nombre: "Patrocinar", linea: "x", enlace: "https://a.co", pasos: "uno", minutos: "2" })));
  assert.equal(r.ok, true, r.error);
  assert.notEqual((await P.listarPruebas(db))[0].slug, "patrocinar");
});

test("el pago aprobado por el valor exacto abre el proyecto una sola vez, y anulado lo cierra", async () => {
  const { db } = await base();
  const id = await S.guardarSolicitud(db, S.leerSolicitud(formulario()));
  assert.equal(S.valorCop(10), 35000);
  assert.equal(S.valorCop(9), 35000);
  assert.equal(S.valorCop(20), 70000);
  assert.equal((await S.crearBorrador(db, id, false, 34999)).ok, false);
  assert.equal((await S.crearBorrador(db, id, false, 35000)).ok, true);
  let c = await S.leerCobro(db, id);
  assert.deepEqual([c.montoCop, c.estado, c.proyecto.abierto], [35000, "pendiente", false]);
  assert.equal(await S.leerCobro(db, "no-es-un-id"), null);

  const tx = (extra = {}) => ({ id: "t1", reference: S.referenciaPatrocinio(id), status: "APPROVED", currency: "COP", amount_in_cents: 3500000, ...extra });
  assert.equal(await S.aplicarPagoPatrocinio(db, tx({ reference: "lp_otro" })), "referencia-ajena");
  assert.equal(await S.aplicarPagoPatrocinio(db, tx({ status: "DECLINED" })), "sin-aprobar");
  assert.equal(await S.aplicarPagoPatrocinio(db, tx({ amount_in_cents: 100 })), "sin-cambio");
  assert.equal(await S.aplicarPagoPatrocinio(db, tx({ currency: "USD" })), "monto-distinto");
  assert.equal((await P.listarPruebas(db))[0].estado, "borrador");
  assert.equal(await S.aplicarPagoPatrocinio(db, tx()), "pagado-y-abierto");
  assert.equal(await S.aplicarPagoPatrocinio(db, tx()), "sin-cambio");
  c = await S.leerCobro(db, id);
  assert.deepEqual([c.estado, c.proyecto.abierto], ["pagado", true]);
  assert.equal((await S.cobrosPatrocinio(db)).length, 1);
  assert.equal(await S.aplicarPagoPatrocinio(db, tx({ id: "otra", status: "VOIDED" })), "sin-cambio");
  assert.equal(await S.aplicarPagoPatrocinio(db, tx({ status: "VOIDED" })), "anulado");
  assert.equal((await S.leerCobro(db, id)).estado, "anulado");
  assert.equal((await P.listarPruebas(db))[0].estado, "cerrado");
});

test("sin cobro no hay enlace de pago, y sin llaves de Wompi no hay botón", async () => {
  const { db } = await base();
  const id = await S.guardarSolicitud(db, S.leerSolicitud(formulario()));
  await S.crearBorrador(db, id, true);
  assert.equal(await S.leerCobro(db, id), null);
  delete process.env.WOMPI_LLAVE_PUBLICA;
  assert.equal(S.urlPagoPatrocinio({ id, montoCop: 35000, correo: "a@b.co" }, "https://lucirme.com/x"), null);
  process.env.WOMPI_LLAVE_PUBLICA = "pub_test_x";
  process.env.WOMPI_SECRETO_INTEGRIDAD = "secreto";
  const u = new URL(S.urlPagoPatrocinio({ id, montoCop: 35000, correo: "a@b.co" }, "https://lucirme.com/x"));
  assert.deepEqual([u.host, u.searchParams.get("amount-in-cents"), u.searchParams.get("currency")], ["checkout.wompi.co", "3500000", "COP"]);
  assert.match(u.searchParams.get("reference"), new RegExp(`^pt_${id}_`));
  delete process.env.WOMPI_LLAVE_PUBLICA;
  delete process.env.WOMPI_SECRETO_INTEGRIDAD;
});
