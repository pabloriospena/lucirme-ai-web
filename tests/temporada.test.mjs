// Productos de temporada: canción, validación, cobro por Wompi, llaves del navegador y limpieza. Contra PGlite.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { leerCancion } from "../src/lib/temporada/cancion.ts";
import { PRODUCTOS, venta } from "../src/lib/temporada/catalogo.ts";
import { aplicarPagoTemporada, esReferenciaTemporada, urlCobroTemporada, verificarPagoTemporada } from "../src/lib/temporada/cobro.ts";
import { anotarKit, aportesDe, crearPedido, tomarGeneracion, guardarDeseos, participante, pedidoMio, pedidoPorInvitacion, pedidoPorToken, quitarAporte, secreto, sumarAporte, sumarMis, vencidos, vigente } from "../src/lib/temporada/datos.ts";
import { esRutaSecreta } from "../src/lib/temporada/privado.ts";
import { validarTarjeta } from "../src/lib/temporada/tarjeta.ts";
import { sortear, validarGrupo } from "../src/lib/temporada/sorteo.ts";
import { escribirKit, leerKit, validarCampana } from "../src/lib/temporada/kit.ts";
import { CIFRAS, costo, MOMENTOS, resumen, validarNomina } from "../src/lib/temporada/nomina.ts";

process.env.WOMPI_LLAVE_PUBLICA = "pub_test_abc";
process.env.WOMPI_SECRETO_INTEGRIDAD = "secreto";

const base = async () => {
  const pg = new PGlite();
  await pg.exec(readFileSync(new URL("../db/046_temporada.sql", import.meta.url), "utf8"));
  await pg.exec(readFileSync(new URL("../db/046_temporada.sql", import.meta.url), "utf8"));
  return async (t, ...v) => (await pg.query(t.reduce((s, x, i) => s + "$" + i + x), v)).rows;
};
const datos = { para: "Sofi", de: "Juan", mensaje: "Hola", cancion: "", desde: "" };
const nuevo = (db) => crearPedido(db, { producto: "san-valentin", email: "a@b.co", datos, fotos: 2 });

test("la canción solo sale de los servicios conocidos y el reproductor se arma con el identificador", () => {
  assert.equal(leerCancion("https://open.spotify.com/intl-es/track/4uLU6hMCjMI75M1A2tKUQC?si=x").reproductor, "https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC");
  assert.equal(leerCancion("https://youtu.be/dQw4w9WgXcQ?t=3").reproductor, "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
  assert.equal(leerCancion("https://music.apple.com/co/album/algo/123?i=456").reproductor, "https://embed.music.apple.com/co/album/algo/123?i=456");
  assert.equal(leerCancion("https://www.deezer.com/es/track/3135556").reproductor, "https://widget.deezer.com/widget/auto/track/3135556");
  for (const malo of ["", "hola", "javascript:alert(1)", "https://open.spotify.com.evil.com/track/4uLU6hMCjMI75M1A2tKUQC", "https://evil.com/?v=dQw4w9WgXcQ", "https://youtube.com/watch?v=corto"]) assert.equal(leerCancion(malo), null, malo);
});

test("la tarjeta pide nombres y mensaje y rechaza canciones de otros sitios", () => {
  assert.equal(validarTarjeta(datos).para, "Sofi");
  assert.match(validarTarjeta({ ...datos, mensaje: "  " }), /mensaje/);
  assert.match(validarTarjeta({ ...datos, cancion: "https://evil.com/x.mp3" }), /Spotify/);
});

test("el pago abre el regalo una sola vez y solo con el monto del catálogo", async () => {
  const db = await base();
  const { pedido } = await nuevo(db);
  const u = new URL(urlCobroTemporada(pedido, "https://lucirme.com/san-valentin/listo", 0));
  const ref = u.searchParams.get("reference");
  assert.ok(esReferenciaTemporada(ref));
  assert.equal(u.searchParams.get("amount-in-cents"), "1990000");
  assert.equal(u.searchParams.get("signature:integrity"), createHash("sha256").update(`${ref}1990000COP${u.searchParams.get("expiration-time")}secreto`).digest("hex"));
  const t = { id: "tx-1", reference: ref, status: "APPROVED", currency: "COP", amount_in_cents: 1990000 };
  assert.equal((await aplicarPagoTemporada(db, { ...t, amount_in_cents: 100 })).estado, "monto-distinto");
  assert.equal((await aplicarPagoTemporada(db, { ...t, status: "PENDING" })).estado, "sin-aprobar");
  assert.equal(vigente(await pedidoPorToken(db, pedido.token)), false, "sin pagar no se ve");
  assert.equal((await verificarPagoTemporada(db, "tx-1", async () => ({ ok: true, json: async () => ({ data: t }) }))).estado, "aplicado");
  assert.equal((await aplicarPagoTemporada(db, t)).estado, "repetido");
  assert.equal(vigente(await pedidoPorToken(db, pedido.token)), true);
  assert.equal((await aplicarPagoTemporada(db, { ...t, status: "VOIDED" })).estado, "revertido");
  assert.equal(vigente(await pedidoPorToken(db, pedido.token)), false);
});

test("solo el navegador con la llave ve su pedido, y lo que no se paga vence", async () => {
  const db = await base();
  const { pedido, llave } = await nuevo(db);
  const cookie = sumarMis("", pedido.id, llave);
  assert.equal((await pedidoMio(db, cookie, pedido.id)).id, pedido.id);
  assert.equal(await pedidoMio(db, sumarMis("", pedido.id, "A".repeat(22)), pedido.id), undefined);
  assert.equal(await pedidoMio(db, "", pedido.id), undefined);
  assert.equal(pedido.token.length, 22);
  assert.equal((await vencidos(db)).length, 0);
  assert.equal((await vencidos(db, Date.now() + 4 * 86_400_000)).length, 1);
});

test("la venta abre y cierra en sus fechas", () => {
  assert.equal(PRODUCTOS["san-valentin"].centavos, 1_990_000);
  assert.equal(venta("san-valentin", "2027-01-24"), "antes");
  assert.equal(venta("san-valentin", "2027-01-25"), "abierta");
  assert.equal(venta("san-valentin", "2027-02-14"), "abierta");
  assert.equal(venta("san-valentin", "2027-02-15"), "cerrada");
});

test("la tarjeta de familia recibe mensajes hasta el tope y solo se borra el que se pide", async () => {
  const db = await base();
  const invita = secreto();
  const { pedido } = await crearPedido(db, { producto: "dia-de-la-madre", email: "a@b.co", datos: { ...datos, invita }, fotos: 0 });
  assert.equal((await pedidoPorInvitacion(db, invita)).id, pedido.id);
  assert.equal(await pedidoPorInvitacion(db, secreto()), undefined);
  const claves = [secreto(), secreto(), secreto()];
  assert.equal(await sumarAporte(db, pedido.id, claves[0], { nombre: "Luis", mensaje: "a" }, false, 2), true);
  assert.equal(await sumarAporte(db, pedido.id, claves[1], { nombre: "Mateo", mensaje: "b" }, true, 2), true);
  assert.equal(await sumarAporte(db, pedido.id, claves[2], { nombre: "Otro", mensaje: "c" }, false, 2), false);
  assert.deepEqual(await quitarAporte(db, pedido.id, claves[1]), [{ foto: true }]);
  assert.deepEqual((await aportesDe(db, pedido.id)).map((a) => a.datos.nombre), ["Luis"]);
  assert.equal(esRutaSecreta("/dia-de-la-madre/sumar/x"), true);
  assert.equal(esRutaSecreta("/san-valentin/para/x"), true);
  assert.equal(esRutaSecreta("/san-valentin"), false);
});

test("el sorteo no deja a nadie consigo mismo ni con quien no debe, y avisa cuando no se puede", () => {
  for (let i = 0; i < 300; i++) {
    const da = sortear(6, [[0, 1], [2, 3]]);
    assert.equal(new Set(da).size, 6);
    da.forEach((b, a) => assert.notEqual(a, b));
    assert.ok(da[0] !== 1 && da[1] !== 0 && da[2] !== 3 && da[3] !== 2);
  }
  assert.equal(sortear(3, [[0, 1]]), null);
  assert.equal(validarGrupo({ grupo: "G", de: "A", personas: "Ana\nLuis\nSofía", vetos: "ana, sofia" }).vetos[0].join(), "0,2");
  assert.match(validarGrupo({ grupo: "G", de: "A", personas: "Ana\nana\nLuis" }), /repetido/);
  assert.match(validarGrupo({ grupo: "G", de: "A", personas: "Ana\nLuis" }), /al menos 3/);
  assert.match(validarGrupo({ grupo: "G", de: "A", personas: "Ana\nLuis\nSol", vetos: "Ana, Pedro" }), /No entendimos/);
});

test("el papelito solo se abre con el grupo pagado", async () => {
  const db = await base();
  const { pedido } = await crearPedido(db, { producto: "amigo-secreto", email: "a@b.co", datos: { grupo: "G" }, fotos: 0 });
  const [a, b] = [secreto(), secreto()];
  await sumarAporte(db, pedido.id, a, { orden: 0, nombre: "Ana", da: b, deseos: "" }, false, 30);
  await sumarAporte(db, pedido.id, b, { orden: 1, nombre: "Luis", da: a, deseos: "" }, false, 30);
  assert.equal(await participante(db, a), undefined);
  await aplicarPagoTemporada(db, { id: "tx-9", reference: `tp_${pedido.id.replaceAll("-", "")}_0a0b0c0d`, status: "APPROVED", currency: "COP", amount_in_cents: 990000 });
  await guardarDeseos(db, b, "Un libro");
  const p = await participante(db, a);
  assert.equal(p.para.datos.nombre, "Luis");
  assert.equal(p.para.datos.deseos, "Un libro");
  assert.equal(esRutaSecreta("/amigo-secreto-navidad/p/x"), true);
});

test("el kit pide lo mínimo, lee lo que devuelve la IA y no deja gastar dos versiones a la vez", async () => {
  const c = { nombre: "Ana", cargo: "Concejo", lugar: "Envigado", historia: "Lleva diez años en la junta de acción comunal.", propuestas: "Más parques\nRutas seguras para ir al colegio", tono: "x" };
  assert.equal(validarCampana(c).tono, "Cercano");
  assert.match(validarCampana({ ...c, cargo: "Presidencia" }), /cargo/);
  const respuesta = JSON.stringify({ lemas: ["a"], presentacion: "b", discurso: ["c"], propuestas: [{ titulo: "d", texto: "e" }], publicaciones: ["f"] });
  const kit = await escribirKit(validarCampana(c), async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: respuesta } }] }) }));
  assert.equal(kit.length, 5);
  assert.equal(kit[3].textos[0], "d\ne");
  assert.equal(await escribirKit(validarCampana(c), async () => ({ ok: false, status: 429 })), null);
  assert.equal(leerKit("no es json"), null);

  const db = await base();
  const { pedido } = await crearPedido(db, { producto: "kit-campana", email: "a@b.co", datos: c, fotos: 0 });
  assert.equal(await tomarGeneracion(db, pedido.id, 2), true);
  assert.equal(await tomarGeneracion(db, pedido.id, 2), false, "ya se está escribiendo");
  await anotarKit(db, pedido.id, null);
  assert.equal(await tomarGeneracion(db, pedido.id, 2), true, "un fallo no gasta versión");
  await anotarKit(db, pedido.id, kit);
  assert.equal(await tomarGeneracion(db, pedido.id, 2), true);
  await anotarKit(db, pedido.id, kit);
  assert.equal(await tomarGeneracion(db, pedido.id, 2), false);
});

test("la nómina usa las cifras de los decretos y el recargo sube en julio", () => {
  assert.equal(Math.round(CIFRAS[2026].minimo * 1.101), CIFRAS[2027].minimo);
  assert.equal(CIFRAS[2027].minimo + CIFRAS[2027].auxilio, 2_222_000);
  const n = validarNomina({ minimos: 1, horas: 0, exonerada: true });
  const [hoy, enero] = [costo(n, MOMENTOS[0]), costo(n, MOMENTOS[1])];
  assert.equal(hoy.salarios, 1_750_905);
  assert.equal(enero.salarios, 1_927_746);
  assert.equal(enero.auxilio, 294_254);
  assert.equal(enero.aportes, Math.round(1_927_746 * 0.16522));
  assert.equal(enero.prestaciones, Math.round((1_927_746 + 294_254) * 0.1766 + 1_927_746 * 0.0417));
  // Ley 2646: en 2027 la exoneración llega hasta 3 mínimos; sobre el exceso, 23 %. En 2026 sigue hasta 10.
  const alto = validarNomina({ grupos: [{ personas: 1, salario: 8_000_000, alza: 0 }], exonerada: true });
  assert.equal(costo(alto, MOMENTOS[0]).aportes, Math.round(8_000_000 * 0.16522));
  assert.equal(costo(alto, MOMENTOS[1]).aportes, Math.round(8_000_000 * 0.16522 + (8_000_000 - 5_783_238) * 0.23));
  const tope = validarNomina({ grupos: [{ personas: 1, salario: 5_783_238, alza: 0 }], exonerada: true });
  assert.equal(costo(tope, MOMENTOS[1]).aportes, Math.round(5_783_238 * 0.16522));
  // Las vacaciones se calculan sin los recargos de domingo.
  const domingo = validarNomina({ grupos: [{ personas: 1, salario: 6_000_000, alza: 0 }], horas: 14 });
  const c = costo(domingo, MOMENTOS[2]);
  assert.equal(c.prestaciones, Math.round((6_000_000 + 400_000) * 0.1766 + 6_000_000 * 0.0417));
  const conDomingos = validarNomina({ grupos: [{ personas: 2, salario: 6_000_000, alza: 5 }], horas: 14, exonerada: false });
  assert.equal(costo(conDomingos, MOMENTOS[1]).recargos, Math.round(14 * (6_300_000 / 210) * 0.9 * 2));
  assert.equal(costo(conDomingos, MOMENTOS[2]).recargos, Math.round(14 * (6_300_000 / 210) * 1 * 2));
  assert.equal(costo(conDomingos, MOMENTOS[2]).auxilio, 0);
  assert.match(validarNomina({ grupos: [{ personas: 1, salario: 100 }] }), /mínimo/);
  assert.match(validarNomina({}), /al menos una/);
  assert.ok(resumen(n).diferencia > 0);
});
