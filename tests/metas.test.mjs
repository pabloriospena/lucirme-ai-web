// Metas y propósitos: cuentas de avance, límites, pagos por Wompi, códigos y lo compartido. Contra PGlite.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { PLANES, TIPOS } from "../src/lib/metas/catalogo.ts";
import {
  archivoCalendario, comoVa, diaSemana, estadoVacio, hitosDe, logrados, lunes, operar, puedeCrear, racha, razon, urlGoogleCalendar, validarDatos, textoAvance, razonBarra, textoDias,
} from "../src/lib/metas/estado.ts";
import { aplicarPagoMetas, esReferenciaMetas, urlCobroMetas, verificarPagoMetas } from "../src/lib/metas/cobro.ts";
import {
  activarBorradores, anotarAvance, borrarItem, cambiarNombres, canjear, compartirItem, crearItem, desmarcar, guardarBorradores, importar, leerEstado, quitarAvance, reclamar,
} from "../src/lib/metas/datos.ts";
import { esDelicado, limpiarIdeas, pedirIdeas } from "../src/lib/metas/ideas.ts";

process.env.WOMPI_LLAVE_PUBLICA = "pub_test_abc";
process.env.WOMPI_SECRETO_INTEGRIDAD = "secreto";

const HOY = "2027-03-10"; // miércoles
const leer = { tipo: "leer", titulo: "Leer 12 libros", meta: 12, freq: "diario", hora: "070000" };
const llamar = { tipo: "llamar", titulo: "Llamar a quienes quiero", porSemana: 2, freq: "tres", hora: "200000" };

test("el avance, las semanas y los hitos salen del día, no de la hora", () => {
  assert.equal(diaSemana(HOY), 3);
  assert.equal(lunes("2027-03-14"), "2027-03-08");
  let e = operar(estadoVacio(), { accion: "crear", item: validarDatos(leer), id: "a" });
  e = operar(e, { accion: "crear", item: validarDatos(llamar), id: "b" });
  e = operar(e, { accion: "avance", id: "a", cantidad: 3, dia: HOY });
  e = operar(e, { accion: "avance", id: "b", cantidad: 1, dia: HOY });
  e = operar(e, { accion: "avance", id: "b", cantidad: 1, dia: HOY });
  const [a, b] = e.items;
  assert.equal(razon(a, HOY), 0.25);
  assert.equal(b.avances.length, 1, "un propósito cuenta una vez por día");
  assert.equal(razon(b, HOY), 0.5);
  assert.deepEqual(logrados(a, HOY).map((h) => h.clave), ["primero", "cuarto"]);
  assert.deepEqual(hitosDe(b).filter((h) => h.gratis).map((h) => h.clave), ["primero"]);
  assert.equal(racha(e.items, HOY), 1);
  assert.equal(racha(e.items, "2027-03-11"), 1, "ayer todavía cuenta");
  assert.equal(comoVa(b, HOY), "Te falta 1 para completar la semana.");
  assert.equal(operar(e, { accion: "desmarcar", id: "b", dia: HOY }).items[1].avances.length, 0);
});

test("gratis es una meta y un propósito", () => {
  let e = operar(estadoVacio(), { accion: "crear", item: validarDatos(leer) });
  assert.equal(puedeCrear(e, "meta"), false);
  assert.equal(puedeCrear(e, "proposito"), true);
  e = operar(e, { accion: "crear", item: validarDatos(leer) });
  assert.equal(e.items.length, 1);
  assert.equal(validarDatos({ ...leer, meta: -1 }), null);
  assert.equal(validarDatos({ ...llamar, porSemana: 4 }), null);
  assert.equal(validarDatos({ ...leer, titulo: "   " }), null);
});

test("el recordatorio empieza en 2027, en un día de la regla y termina con el año", () => {
  const i = { ...validarDatos({ ...llamar, freq: "semana" }), id: "x", avances: [], ideas: [], compartida: false, mia: true };
  const u = new URL(urlGoogleCalendar(i, "2026-12-27"));
  assert.equal(u.searchParams.get("dates"), "20270103T200000/20270103T201500");
  assert.equal(u.searchParams.get("recur"), "RRULE:FREQ=WEEKLY;BYDAY=SU;UNTIL=20271231T235959");
  assert.match(archivoCalendario(i, HOY), /DTSTART:20270314T200000/);
});

test("las ideas delicadas no van a la IA y se limpian las que no sirven", async () => {
  assert.equal(esDelicado("Bajar 10 kilos"), true);
  assert.equal(esDelicado("Ahorrar 3.000.000 de pesos"), false);
  const nunca = async () => assert.fail("no debía llamar");
  assert.deepEqual(await pedirIdeas({ tipo: "propia", titulo: "Bajar de peso" }, nunca), []);
  assert.deepEqual(limpiarIdeas(["Lee dos páginas hoy.", "Mira www.x.com ahora", "Haz dieta ya mismo", 7]), ["Lee dos páginas hoy."]);
});

const base = async () => {
  const pg = new PGlite();
  for (const f of readdirSync("db").filter((f) => f.endsWith(".sql")).sort()) {
    await pg.exec(readFileSync(`db/${f}`, "utf8").replace(/create extension[^;]*;/gi, ""));
  }
  const db = async (partes, ...valores) => (await pg.query(partes.reduce((t, p, i) => t + "$" + i + p), valores)).rows;
  const usuario = async (nombre) => (await db`insert into usuarios (clerk_user_id, email) values (${"c_" + nombre}, ${nombre + "@correo.co"}) returning id`)[0].id;
  return { db, usuario };
};

const tx = (url, extra = {}) => ({
  id: "1-abc-1", status: "APPROVED", currency: "COP",
  reference: new URL(url).searchParams.get("reference"),
  amount_in_cents: Number(new URL(url).searchParams.get("amount-in-cents")), ...extra,
});
const cobro = (usuarioId, plan, regalo = false) => urlCobroMetas({ plan, regalo, usuarioId, email: "a@b.co", volver: "https://lucirme.com/metas/mi-ano" });

test("los precios aprobados van firmados y la referencia es propia", async () => {
  assert.deepEqual(Object.values(PLANES).map((p) => p.centavos), [2_990_000, 4_490_000, 6_990_000]);
  const url = cobro("11111111-2222-3333-4444-555555555555", "familia");
  assert.equal(new URL(url).searchParams.get("amount-in-cents"), "6990000");
  assert.equal(esReferenciaMetas(new URL(url).searchParams.get("reference")), true);
  assert.equal(esReferenciaMetas("sv_propuesta_uno_x"), false);
  assert.equal(cobro("11111111-2222-3333-4444-555555555555", "oro"), null);
});

test("el pago activa el plan una sola vez, y una anulación lo cierra", async () => {
  const { db, usuario } = await base();
  const ana = await usuario("ana");
  assert.equal((await crearItem(db, ana, leer, HOY)).ok, true);
  assert.deepEqual(await crearItem(db, ana, leer, HOY), { ok: false, error: "sin-plan" });

  const url = cobro(ana, "personal");
  assert.equal((await aplicarPagoMetas(db, tx(url, { amount_in_cents: 100 }))).estado, "monto-distinto");
  assert.equal((await aplicarPagoMetas(db, tx(url, { status: "DECLINED" }))).estado, "sin-aprobar");
  const pedir = async () => ({ ok: true, json: async () => ({ data: tx(url) }) });
  assert.equal((await verificarPagoMetas(db, "1-abc-1", pedir)).estado, "aplicado");
  assert.equal((await aplicarPagoMetas(db, tx(url))).estado, "repetido");
  let e = await leerEstado(db, ana, HOY);
  assert.equal(e.plan.id, "personal");
  assert.equal(e.plan.codigo, null, "un plan de un cupo no muestra código");
  assert.equal((await crearItem(db, ana, leer, HOY)).ok, true);
  assert.equal((await leerEstado(db, ana, "2028-01-01")).plan, null, "el acceso termina con 2027");

  assert.equal((await aplicarPagoMetas(db, tx(url, { status: "VOIDED" }))).estado, "revertido");
  e = await leerEstado(db, ana, HOY);
  assert.equal(e.plan, null);
  assert.equal(e.items.length, 2, "lo anotado no se borra");
});

test("regalo, cupos de pareja y lo compartido", async () => {
  const { db, usuario } = await base();
  const [ana, beto, cata] = [await usuario("ana"), await usuario("beto"), await usuario("cata")];
  const url = cobro(ana, "pareja", true);
  await aplicarPagoMetas(db, tx(url));
  let e = await leerEstado(db, ana, HOY);
  assert.equal(e.plan, null, "un regalo no activa a quien lo paga");
  assert.equal(e.regalos.length, 1);
  const codigo = e.regalos[0].codigo;
  assert.match(codigo, /^M27 [A-Z2-9]{4} [A-Z2-9]{4}$/);

  assert.deepEqual(await canjear(db, beto, "M27 ZZZZ ZZZZ", HOY), { ok: false, error: "codigo" });
  assert.equal((await canjear(db, beto, codigo.toLowerCase().replaceAll(" ", ""), HOY)).ok, true);
  assert.equal((await canjear(db, cata, codigo, HOY)).ok, true);
  assert.deepEqual(await canjear(db, ana, codigo, HOY), { ok: false, error: "sin-cupo" });
  assert.equal((await leerEstado(db, ana, HOY)).regalos.length, 0);
  assert.equal((await leerEstado(db, beto, HOY)).plan.codigo, codigo);
  assert.equal((await leerEstado(db, cata, HOY)).plan.codigo, null);

  const { id } = await crearItem(db, beto, leer, HOY);
  assert.equal((await leerEstado(db, cata, HOY)).items.length, 0);
  assert.deepEqual(await anotarAvance(db, cata, { id, cantidad: 1, dia: HOY }, HOY), { ok: false, error: "no-existe" });
  assert.equal((await compartirItem(db, beto, id, true, HOY)).ok, true);
  assert.equal((await anotarAvance(db, cata, { id, cantidad: 2, dia: HOY }, HOY)).ok, true);
  const visto = (await leerEstado(db, beto, HOY)).items[0];
  assert.equal(visto.avances[0].cantidad, 2);
  assert.equal(visto.avances[0].mio, false);
  assert.deepEqual(await borrarItem(db, cata, id), { ok: false, error: "no-existe" });
  assert.equal((await quitarAvance(db, cata, { id, avanceId: visto.avances[0].id }, HOY)).ok, true);
  assert.equal((await leerEstado(db, ana, HOY)).items.length, 0, "quien no está en el pase no ve nada");
});

test("al pasar a otro grupo, lo compartido vuelve a ser privado", async () => {
  const { db, usuario } = await base();
  const [ana, beto, cata] = [await usuario("ana"), await usuario("beto"), await usuario("cata")];
  await aplicarPagoMetas(db, tx(cobro(ana, "pareja")));
  const codigoPareja = (await leerEstado(db, ana, HOY)).plan.codigo;
  await canjear(db, beto, codigoPareja, HOY);
  const { id } = await crearItem(db, beto, leer, HOY);
  await compartirItem(db, beto, id, true, HOY);
  assert.equal((await leerEstado(db, ana, HOY)).items.length, 1);
  // Volver a poner el mismo código no cambia nada.
  await canjear(db, beto, codigoPareja, HOY);
  assert.equal((await leerEstado(db, ana, HOY)).items.length, 1);

  await aplicarPagoMetas(db, tx(cobro(cata, "familia"), { id: "2-abc-2" }));
  assert.equal((await canjear(db, beto, (await leerEstado(db, cata, HOY)).plan.codigo, HOY)).ok, true);
  assert.equal((await leerEstado(db, cata, HOY)).items.length, 0, "el grupo nuevo no ve lo que se compartió antes");
  assert.equal((await leerEstado(db, beto, HOY)).items[0].compartida, false);

  // También al subir de plan pagando.
  const propia = await crearItem(db, ana, leer, HOY);
  await compartirItem(db, ana, propia.id, true, HOY);
  await aplicarPagoMetas(db, tx(cobro(ana, "familia"), { id: "3-abc-3" }));
  assert.equal((await leerEstado(db, ana, HOY)).plan.id, "familia");
  assert.equal((await leerEstado(db, ana, HOY)).items[0].compartida, false);
});

test("personas sin cuenta en familia, propósito una vez al día e importar lo del navegador", async () => {
  const { db, usuario } = await base();
  const [ana, dani] = [await usuario("ana"), await usuario("dani")];
  await aplicarPagoMetas(db, tx(cobro(ana, "familia")));
  for (const n of ["Nico", "Sara", "Juan", "Leo"]) assert.equal((await cambiarNombres(db, ana, { nombre: n }, HOY)).ok, true);
  assert.deepEqual(await cambiarNombres(db, ana, { nombre: "Otro" }, HOY), { ok: false, error: "sin-cupo" });
  const codigo = (await leerEstado(db, ana, HOY)).plan.codigo;
  assert.deepEqual(await canjear(db, dani, codigo, HOY), { ok: false, error: "sin-cupo" });
  await cambiarNombres(db, ana, { nombre: "Leo", quitar: true }, HOY);
  assert.equal((await canjear(db, dani, codigo, HOY)).ok, true);

  const eli = await usuario("eli");
  const local = { nombre: "Eli", items: [{ ...llamar, avances: [{ cantidad: 1, dia: "2027-03-09" }, { cantidad: 1, dia: "2030-01-01" }] }, { ...leer, avances: [] }, leer] };
  await importar(db, eli, local, HOY);
  await importar(db, eli, local, HOY);
  const e = await leerEstado(db, eli, HOY);
  assert.equal(e.nombre, "Eli");
  assert.deepEqual(e.items.map((i) => i.tipo), ["llamar", "leer"]);
  assert.equal(e.items[0].avances.length, 1);
  const id = e.items[0].id;
  await anotarAvance(db, eli, { id, dia: HOY }, HOY);
  await anotarAvance(db, eli, { id, dia: HOY }, HOY);
  assert.equal((await leerEstado(db, eli, HOY)).items[0].avances.length, 2);
  await desmarcar(db, eli, { id, dia: HOY }, HOY);
  assert.equal((await leerEstado(db, eli, HOY)).items[0].avances.length, 1);
});

test("quien pagó se reconoce por el correo del pago", async () => {
  const { db, usuario } = await base();
  const fabi = await usuario("fabi");
  await db`insert into metas_pases (transaccion, comprador_email, plan, centavos, codigo)
    values ('enlace-1', 'fabi@correo.co', 'personal', 2990000, 'M27 AAAA BBBB')`;
  await reclamar(db, fabi, ["otro@correo.co"], HOY);
  assert.equal((await leerEstado(db, fabi, HOY)).plan, null);
  await reclamar(db, fabi, ["Fabi@correo.co"], HOY);
  await reclamar(db, fabi, ["fabi@correo.co"], HOY);
  assert.equal((await leerEstado(db, fabi, HOY)).plan.id, "personal");
});

test("lo leído de una foto queda en la forma de la app, sin repetidos ni frases de daño", async () => {
  const { normalizar, mimeDe, leerFoto } = await import("../src/lib/metas/foto.ts");
  const r = normalizar({ items: [
    { texto: "Ahorrar 3 millones", clase: "meta", tipo: "ahorro", cantidad: 3000000 },
    { texto: "Leer más", clase: "meta", tipo: "leer" },
    { texto: "Llamar a mi mamá", clase: "proposito", tipo: "llamar", veces_por_semana: 4 },
    { texto: "llamar a mi mamá", clase: "proposito", tipo: "llamar" },
    { texto: "Correr", clase: "proposito", tipo: "ahorro" },
    { texto: "cortarme", clase: "proposito" },
    { texto: " ", clase: "meta" },
  ] });
  assert.deepEqual(r.map((x) => [x.tipo, x.titulo, x.meta, x.porSemana, x.escrita]), [
    ["ahorro", "Ahorrar 3 millones", 3000000, 0, true],
    ["leer", "Leer más", 12, 0, false],
    ["llamar", "Llamar a mi mamá", 0, 3, true],
    ["mio", "Correr", 0, 3, false],
  ]);
  assert.equal(normalizar({ items: Array.from({ length: 30 }, (_, i) => ({ texto: `cosa ${i}`, clase: "meta" })) }).length, 30);
  assert.deepEqual(normalizar(null), []);
  assert.equal(mimeDe(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), "image/jpeg");
  assert.equal(mimeDe(new Uint8Array([0x25, 0x50, 0x44, 0x46])), null);
  // Si el primer modelo falla, lo intenta el segundo.
  let n = 0;
  const pedir = async () => (++n === 1 ? { ok: false, status: 503 } : { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: '{"items":[{"texto":"Dormir a tiempo","clase":"proposito","tipo":"dormir"}]}' }] } }] }) });
  assert.equal((await leerFoto(new Uint8Array([0xff, 0xd8, 0xff]), "image/jpeg", pedir))[0].titulo, "Dormir a tiempo");
  assert.equal(await leerFoto(new Uint8Array([0xff, 0xd8, 0xff]), "image/jpeg", async () => ({ ok: false, status: 500 })), null);
});

test("si el primer modelo de la foto se demora, se le pide al segundo sin esperar a que falle", async () => {
  const { leerFoto } = await import("../src/lib/metas/foto.ts");
  const foto = new Uint8Array([0xff, 0xd8, 0xff]);
  const bien = { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: "pensando", thought: true }, { text: '{"items":[{"texto":"Leer 12 libros","clase":"meta","tipo":"leer","cantidad":12}]}' }] } }] }) };
  const pedidos = [];
  const lento = (url, o) => {
    pedidos.push({ url: String(url), cuerpo: JSON.parse(o.body), corte: o.signal });
    if (!String(url).includes("lite")) return new Promise((_, mal) => o.signal.addEventListener("abort", () => mal(new Error("cortado"))));
    return Promise.resolve(bien);
  };
  assert.equal((await leerFoto(foto, "image/jpeg", lento, 20))[0].titulo, "Leer 12 libros");
  assert.equal(pedidos.length, 2);
  assert.equal(pedidos[0].corte.aborted, true);
  assert.deepEqual(pedidos[0].cuerpo.generationConfig.thinkingConfig, { thinkingLevel: "low" });
  assert.equal("temperature" in pedidos[0].cuerpo.generationConfig, false);
  // Si responde a tiempo, no se pide dos veces.
  let veces = 0;
  await leerFoto(foto, "image/jpeg", async () => { veces++; return bien; }, 20);
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(veces, 1);
  // Un modelo que no acepta el ajuste de pensar poco responde sin él.
  const sinAjuste = [];
  const r = await leerFoto(foto, "image/jpeg", async (_, o) => {
    const g = JSON.parse(o.body).generationConfig;
    sinAjuste.push("thinkingConfig" in g);
    return g.thinkingConfig ? { ok: false, status: 400 } : bien;
  }, 5000);
  assert.equal(r.length, 1);
  assert.deepEqual(sinAjuste, [true, false]);
});

test("la cortesía queda en Familia para su correo verificado, una sola vez", async () => {
  const { db } = await base();
  const { reclamar, paseDe } = await import("../src/lib/metas/datos.ts");
  const [u] = await db`insert into usuarios (clerk_user_id, email) values ('c_pablo', 'pablo@lucirme.com') returning id`;
  await reclamar(db, u.id, ["Pablo@LuciRMe.com"], "2027-01-02");
  await reclamar(db, u.id, ["pablo@lucirme.com"], "2027-01-03");
  const p = await paseDe(db, u.id, "2027-01-03");
  assert.equal(p.plan, "familia");
  assert.equal(p.titular, true);
  assert.match(p.codigo, /^M27 [0-9A-F]{4} [0-9A-F]{4}$/);
});

test("las horas y el ejercicio se piensan por semana y se guardan como el año", () => {
  const horas = validarDatos({ tipo: "idioma", titulo: "Aprender un idioma", meta: 104, hora: "070000" });
  let e = operar(estadoVacio(), { accion: "crear", item: horas, id: "h" });
  e = operar(e, { accion: "avance", id: "h", cantidad: 1.5, dia: HOY });
  e = operar(e, { accion: "avance", id: "h", cantidad: 3, dia: "2027-03-01" });
  const [i] = e.items;
  assert.equal(textoAvance(i, HOY), "1,5 de 2 horas esta semana");
  assert.equal(comoVa(i, HOY), "Te faltan 0,5 horas para completar la semana.");
  assert.equal(razonBarra(i, HOY), 0.75);
  assert.equal(razon(i, HOY), 4.5 / 104);
  assert.equal(TIPOS.idioma.pregunta, "¿Cuántas horas a la semana?");
  assert.deepEqual(TIPOS.ejercicio.opciones.map(([, v]) => v / 52), [2, 3, 5]);
});

test("el recordatorio va en los días y la hora elegidos, y lo anterior se convierte", () => {
  assert.deepEqual(validarDatos({ ...llamar, freq: "tres" }).dias, [1, 3, 5]);
  assert.deepEqual(validarDatos({ ...llamar, dias: [6, 2, 2, 9] }).dias, [2, 6]);
  assert.deepEqual(validarDatos({ ...llamar, dias: [], freq: undefined }).dias, [0, 1, 2, 3, 4, 5, 6]);
  assert.equal(validarDatos({ ...llamar, hora: "246000" }).hora, "070000");
  assert.equal(textoDias([2, 6]), "Cada martes y sábado");
  const item = { ...validarDatos({ ...llamar, dias: [2, 6], hora: "235000" }), id: "x", avances: [], ideas: [], compartida: false, mia: true };
  const u = new URL(urlGoogleCalendar(item, "2026-12-27"));
  assert.equal(u.searchParams.get("dates"), "20270102T235000/20270103T000500");
  assert.equal(u.searchParams.get("recur"), "RRULE:FREQ=WEEKLY;BYDAY=TU,SA;UNTIL=20271231T235959");
  assert.equal(archivoCalendario([item, { ...item, id: "y" }], HOY).match(/BEGIN:VEVENT/g).length, 2);
});

test("de la foto, las horas y veces a la semana quedan como el año", async () => {
  const { normalizar } = await import("../src/lib/metas/foto.ts");
  const r = normalizar({ items: [
    { texto: "Inglés 3 horas", clase: "meta", tipo: "idioma", por_semana: 3 },
    { texto: "Gimnasio", clase: "meta", tipo: "ejercicio" },
  ] });
  assert.deepEqual(r.map((x) => [x.meta, x.escrita]), [[156, true], [156, false]]);
});

test("con plan no hay límite de metas y propósitos", async () => {
  const lleno = { ...estadoVacio(), plan: { id: "personal" } };
  let e = lleno;
  for (let i = 0; i < 15; i++) e = operar(e, { accion: "crear", item: validarDatos(leer) });
  assert.equal(e.items.length, 15);
  const { db, usuario } = await base();
  const ana = await usuario("limite");
  await aplicarPagoMetas(db, tx(cobro(ana, "personal")), HOY);
  for (let i = 0; i < 15; i++) assert.equal((await crearItem(db, ana, leer, HOY)).ok, true);
});

test("rituales de fin de año, gratis siempre y sin repetidos", async () => {
  const { RITUALES, el31, misRituales, comoVanRituales, tituloRituales, textoRituales, urlAvisoRituales, archivoAvisoRituales } = await import("../src/lib/metas/rituales.ts");
  assert.equal(el31("2026-12-26"), "2026-12-31");
  assert.equal(el31("2027-01-05"), "2026-12-31");
  assert.equal(el31("2027-01-06"), "2027-12-31");
  assert.equal(el31("2028-12-31"), "2028-12-31");
  assert.equal(RITUALES.length, 25);
  assert.equal(RITUALES.filter((r) => r.espiritual).length, 13);
  for (const id of ["uvas", "sahumerio", "incienso", "vela", "bano", "sal"]) assert.ok(RITUALES.find((r) => r.id === id)?.cuidado, id);
  assert.equal(new Set(RITUALES.map((r) => r.id)).size, RITUALES.length);
  const lista = misRituales([{ id: "uvas", nombre: "Comer las doce uvas", hecho: true }, { id: "x", nombre: "comer las doce uvas" }, { id: "", nombre: "Sin id" }, { id: "mio-1", nombre: "  Bailar  " }, null]);
  assert.deepEqual(lista, [{ id: "uvas", nombre: "Comer las doce uvas", hecho: true }, { id: "mio-1", nombre: "Bailar", hecho: false }]);
  assert.equal(comoVanRituales(lista), "Te falta uno");
  assert.equal(comoVanRituales(lista.map((r) => ({ ...r, hecho: true }))), "Lista completa");
  assert.equal(tituloRituales("2026-12-28"), "Tus rituales para el 31");
  assert.equal(tituloRituales("2026-12-31"), "Hoy es 31. Marca los que vayas haciendo");
  assert.equal(tituloRituales("2027-01-02"), "Así recibiste el año");
  assert.equal(tituloRituales("2027-03-10"), "Tus rituales para el 31");
  assert.equal(textoRituales(lista), "Ya hice 1 de 2 rituales de fin de año. Comer las doce uvas, para la suerte. Arma los tuyos.");
  assert.equal(textoRituales(lista.map((r) => ({ ...r, hecho: false }))), "Estos son mis rituales de fin de año. Comer las doce uvas, para la suerte. Bailar. Arma los tuyos.");
  for (const r of RITUALES) assert.match(r.para, /^Para [a-záéíóúñ ]{3,30}$/, r.id);
  assert.match(urlAvisoRituales(lista, "2026-12-26"), /dates=20261231T180000/);
  assert.match(urlAvisoRituales(lista, "2027-03-10"), /dates=20271231T180000/);
  const ics = archivoAvisoRituales(lista, "20261226T000000Z", "2026-12-26");
  assert.ok(archivoAvisoRituales(lista, "20270310T000000Z", "2027-03-10").includes("DTSTART:20271231T180000"));
  assert.ok(ics.includes("DTSTART:20261231T180000\r\n"));
  assert.ok(ics.includes("DESCRIPTION:Comer las doce uvas\\, Bailar."));
  assert.deepEqual(misRituales("x"), []);
});

test("reporte de un problema, con lo mínimo y sin correo inventado", async () => {
  const { leerReporte, enviarReporte } = await import("../src/lib/metas/reporte.ts");
  assert.deepEqual(leerReporte({ texto: " " }), { falta: "texto" });
  assert.deepEqual(leerReporte({ texto: "No abre", correo: "nada" }), { falta: "correo" });
  const r = leerReporte({ texto: "No abre la foto", pantalla: "Cargar foto", metas: ["x"] });
  assert.deepEqual(r, { texto: "No abre la foto", correo: "", pantalla: "Cargar foto" });
  let cuerpo = "";
  assert.equal(await enviarReporte("https://hook", r, async (_u, o) => { cuerpo = o.body; return new Response("ok"); }, new Date("2026-12-26T15:00:00Z")), true);
  assert.ok(cuerpo.startsWith('{"tipo":"reporte_problema"'));
  assert.ok(cuerpo.includes("26 de diciembre de 2026"));
  assert.equal(await enviarReporte("https://hook", r, async () => new Response("no", { status: 500 })), false);
  assert.equal(await enviarReporte("https://hook", r, async () => { throw new Error("red"); }), false);
});

test("pago en dólares con Polar, una sola vez, por la cuenta o por el correo", async () => {
  const { db, usuario } = await base();
  const ana = await usuario("ana");
  const { aplicarPagoPolarMetas, POLAR_METAS, urlCobroPolarMetas, planDePolar } = await import("../src/lib/metas/cobro.ts");
  assert.deepEqual(Object.values(PLANES).map((p) => p.usd), [9, 14, 19]);
  const url = new URL(urlCobroPolarMetas({ plan: "familia", regalo: false, usuarioId: ana, email: "ana@correo.co" }));
  assert.equal(url.origin, "https://buy.polar.sh");
  assert.equal(url.searchParams.get("customer_email"), "ana@correo.co");
  const referencia = url.searchParams.get("reference_id");
  assert.match(referencia, /^mt_familia_yo_[0-9a-f]{32}_[0-9a-f]{8}$/);
  assert.equal(planDePolar("otro-producto"), undefined);
  const pago = { tipo: "aprobada", transaccion: "orden-1", productoId: POLAR_METAS.pareja.producto, email: "otro@ejemplo.com" };
  assert.equal((await aplicarPagoPolarMetas(db, { ...pago, productoId: "x" }, referencia)).estado, "ajena");
  // El plan sale del producto pagado, aunque la referencia diga otra cosa.
  assert.equal((await aplicarPagoPolarMetas(db, pago, referencia)).estado, "aplicado");
  assert.equal((await aplicarPagoPolarMetas(db, pago, referencia)).estado, "repetido");
  assert.equal((await leerEstado(db, ana, HOY)).plan.id, "pareja");
  assert.equal((await aplicarPagoPolarMetas(db, { ...pago, tipo: "revertida" })).estado, "revertido");
  assert.equal((await leerEstado(db, ana, HOY)).plan, null);

  // Sin referencia se reconoce por el correo, y sin cuenta queda esperando a que la persona entre.
  const otra = { ...pago, transaccion: "orden-2", productoId: POLAR_METAS.personal.producto, email: "ana@correo.co" };
  assert.equal((await aplicarPagoPolarMetas(db, otra)).usuarioId, ana);
  assert.equal((await leerEstado(db, ana, HOY)).plan.id, "personal");
  const sin = { ...pago, transaccion: "orden-3", productoId: POLAR_METAS.personal.producto, email: "nueva@correo.co" };
  assert.equal((await aplicarPagoPolarMetas(db, sin)).usuarioId, undefined);
  const nueva = await usuario("nueva");
  await reclamar(db, nueva, ["nueva@correo.co"], HOY);
  assert.equal((await leerEstado(db, nueva, HOY)).plan.id, "personal");
});

test("un regalo pagado en dólares deja un código para quien paga, sin darle el plan", async () => {
  const { db, usuario } = await base();
  const ana = await usuario("ana");
  const beto = await usuario("beto");
  const { aplicarPagoPolarMetas, POLAR_METAS, urlCobroPolarMetas } = await import("../src/lib/metas/cobro.ts");
  const referencia = new URL(urlCobroPolarMetas({ plan: "personal", regalo: true, usuarioId: ana, email: "ana@correo.co" })).searchParams.get("reference_id");
  assert.match(referencia, /^mt_personal_regalo_/);
  const pago = { tipo: "aprobada", transaccion: "orden-r1", productoId: POLAR_METAS.personal.producto, email: "ana@correo.co" };
  const r = await aplicarPagoPolarMetas(db, pago, referencia);
  assert.deepEqual([r.estado, r.regalo, r.usuarioId], ["aplicado", true, ana]);
  const deAna = await leerEstado(db, ana, HOY);
  assert.equal(deAna.plan, null);
  assert.equal(deAna.regalos.length, 1);
  assert.ok((await canjear(db, beto, deAna.regalos[0].codigo, HOY)).ok);
  assert.equal((await leerEstado(db, beto, HOY)).plan.id, "personal");
  await aplicarPagoPolarMetas(db, { ...pago, tipo: "revertida" });
  assert.equal((await leerEstado(db, beto, HOY)).plan, null);
});

test("la compra confirmada lleva plan, proveedor, moneda y valor de lista", async () => {
  const { datosPagoMetas } = await import("../src/lib/metas/medir.ts");
  assert.deepEqual(datosPagoMetas("pareja", false, "wompi"), { plan: "pareja", regalo: false, proveedor: "wompi", moneda: "COP", valor: 44900 });
  assert.deepEqual(datosPagoMetas("familia", true, "polar"), { plan: "familia", regalo: true, proveedor: "polar", moneda: "USD", valor: 19 });
});

test("cada ritual del catálogo tiene receta, sin signos que la web no usa", async () => {
  const { RITUALES, RECETAS } = await import("../src/lib/metas/rituales.ts");
  assert.deepEqual(Object.keys(RECETAS).sort(), RITUALES.map((r) => r.id).sort());
  for (const r of RITUALES) {
    const { necesitas, pasos } = RECETAS[r.id];
    assert.ok(necesitas.length && pasos.length >= 3, r.id);
    for (const t of [...necesitas, ...pasos, r.cuidado ?? ""]) assert.doesNotMatch(t, /["'“”«»:;()—–-]|borrador/i, `${r.id} ${t}`);
  }
});

test("puntos en Metas: 250 cuando el invitado paga, y el plan Personal con la mitad o todo en puntos", async () => {
  const { db, usuario } = await base();
  const { leerSaldo, minimoInvitacion } = await import("../src/lib/puntos.ts");
  assert.deepEqual([minimoInvitacion(450), minimoInvitacion(900)], [200, 300], "lo que dicen los Términos y la tarjeta");
  const { apartarMitad, canjearPersonal, leerPuntosMetas } = await import("../src/lib/metas/puntos.ts");
  const persona = async (n) => ({ id: await usuario(n), clerkUserId: "c_" + n });
  const ana = await persona("ana");
  let pagos = 0;
  const paga = async (quien, extra = {}, datos = {}) => {
    const url = urlCobroMetas({ plan: "personal", regalo: false, usuarioId: quien.id, email: "x@correo.co", volver: "https://x.test/", ...datos });
    const t = tx(url, { id: `1-pago-${++pagos}`, ...extra });
    return { t, r: await aplicarPagoMetas(db, t) };
  };
  const invitado = async (aliado, n) => {
    const u = await persona(n);
    await db`insert into referidos (aliado_id, referido_id) values (${aliado.id}, ${u.id})`;
    return u;
  };

  // Solo cuenta cuando paga, y una vez por persona.
  const leo = await invitado(ana, "leo");
  assert.equal((await leerSaldo(db, "c_ana")).total, 0);
  assert.equal(await apartarMitad(db, ana, "aaaaaaaa", HOY), "puntos-insuficientes");
  await paga(leo);
  await paga(leo, {}, { regalo: true });
  assert.equal((await leerSaldo(db, "c_ana")).total, 250);
  await paga(await invitado(ana, "sol"));
  assert.deepEqual(await leerPuntosMetas(db, ana), { total: 500, faltanMitad: 0, faltanCompleto: 400 });
  assert.equal(await canjearPersonal(db, ana, HOY), "puntos-insuficientes");

  // La mitad: se apartan los puntos, se cobra la mitad exacta y abre el plan.
  assert.equal(await apartarMitad(db, ana, "bbbbbbbb", HOY), "listo");
  assert.equal(await apartarMitad(db, ana, "cccccccc", HOY), "listo", "un segundo intento no gasta dos veces");
  assert.equal((await leerSaldo(db, "c_ana")).total, 50);
  const mala = await paga(ana, { amount_in_cents: 100 }, { mitad: "cccccccc" });
  assert.equal(mala.r.estado, "monto-distinto");
  await db`update canjes set revocado_at = now() where usuario_id = ${ana.id}`;
  const { t, r } = await paga(ana, {}, { mitad: "cccccccc" });
  assert.equal(t.amount_in_cents, 1_495_000);
  assert.deepEqual([r.estado, r.mitad, r.plan], ["aplicado", true, "personal"]);
  assert.equal((await leerSaldo(db, "c_ana")).total, 50, "si se habían devuelto, se vuelven a gastar");
  await db`update canjes set created_at = now() - interval '3 hours' where usuario_id = ${ana.id}`;
  await leerPuntosMetas(db, ana);
  assert.equal((await leerSaldo(db, "c_ana")).total, 50, "lo pagado no se devuelve solo");
  assert.equal(await canjearPersonal(db, ana, HOY), "ya-tienes");
  await aplicarPagoMetas(db, { ...t, status: "VOIDED" });
  assert.equal((await leerSaldo(db, "c_ana")).total, 500, "si el pago se anula, vuelven los puntos");

  // Todo en puntos: 900, sin cobro, y quien lo invitó no gana porque no pagó.
  const max = await persona("max");
  for (const n of ["a1", "a2", "a3", "a4"]) await paga(await invitado(max, n));
  const eva = await invitado(ana, "eva");
  await db`update referidos set aliado_id = ${eva.id} where referido_id = ${max.id}`;
  assert.equal((await leerSaldo(db, "c_max")).total, 1000);
  assert.equal(await canjearPersonal(db, max, HOY), "listo");
  assert.equal((await leerSaldo(db, "c_max")).total, 100);
  assert.equal((await db`select centavos from metas_pases where comprador_id = ${max.id}`)[0].centavos, 0);
  assert.equal((await leerSaldo(db, "c_eva")).total, 0);
});

test("el enlace del pago a medias vence en una hora y lo apartado vuelve a las dos", async () => {
  const { db, usuario } = await base();
  const { leerSaldo } = await import("../src/lib/puntos.ts");
  const { apartarMitad, leerPuntosMetas } = await import("../src/lib/metas/puntos.ts");
  const ana = { id: await usuario("ana"), clerkUserId: "c_ana" };
  for (const n of ["b1", "b2"]) {
    const id = await usuario(n);
    await db`insert into referidos (aliado_id, referido_id) values (${ana.id}, ${id})`;
    await db`insert into metas_pases (transaccion, comprador_id, plan, centavos, codigo) values (${"t" + n}, ${id}, 'personal', 2990000, ${"M27 " + n})`;
  }
  assert.equal(await apartarMitad(db, ana, "dddddddd", HOY), "listo");
  await leerPuntosMetas(db, ana);
  assert.equal((await leerSaldo(db, "c_ana")).total, 50);
  await db`update canjes set created_at = now() - interval '90 minutes' where usuario_id = ${ana.id}`;
  await leerPuntosMetas(db, ana);
  assert.equal((await leerSaldo(db, "c_ana")).total, 50, "todavía apartados");
  await db`update canjes set created_at = now() - interval '3 hours' where usuario_id = ${ana.id}`;
  await leerPuntosMetas(db, ana);
  assert.equal((await leerSaldo(db, "c_ana")).total, 500);

  // El enlace lleva vencimiento firmado. Un plan completo no.
  const datos = { plan: "personal", regalo: false, usuarioId: ana.id, email: "a@b.co", volver: "https://x.test/" };
  const u = new URL(urlCobroMetas({ ...datos, mitad: "eeeeeeee" }));
  const vence = u.searchParams.get("expiration-time");
  const minutos = (Date.parse(vence) - Date.now()) / 60_000;
  assert.ok(minutos > 59 && minutos <= 60, String(minutos));
  const firma = createHash("sha256").update(`${u.searchParams.get("reference")}1495000COP${vence}secreto`).digest("hex");
  assert.equal(u.searchParams.get("signature:integrity"), firma);
  assert.equal(new URL(urlCobroMetas(datos)).searchParams.has("expiration-time"), false);
});

test("dos intentos de pago a medias gastan los puntos una sola vez, y el pago abierto no se libera para el canje completo", async () => {
  const { db, usuario } = await base();
  const { leerSaldo } = await import("../src/lib/puntos.ts");
  const { apartarMitad, canjearPersonal, leerPuntosMetas } = await import("../src/lib/metas/puntos.ts");
  const ana = { id: await usuario("ana"), clerkUserId: "c_ana" };
  for (const n of ["b1", "b2", "b3", "b4"]) {
    const id = await usuario(n);
    await db`insert into referidos (aliado_id, referido_id) values (${ana.id}, ${id})`;
    await db`insert into metas_pases (transaccion, comprador_id, plan, centavos, codigo) values (${"t" + n}, ${id}, 'personal', 2990000, ${"M27 " + n})`;
  }
  const url = urlCobroMetas({ plan: "personal", regalo: false, usuarioId: ana.id, email: "a@b.co", volver: "https://x.test/", mitad: "11111111" });
  assert.equal(await apartarMitad(db, ana, "11111111", HOY), "listo");
  assert.equal(await canjearPersonal(db, ana, HOY), "apartados", "con 1000 y 450 apartados no alcanza para 900");
  assert.equal(await apartarMitad(db, ana, "22222222", HOY), "listo");
  assert.equal((await aplicarPagoMetas(db, tx(url))).estado, "aplicado");
  await db`update canjes set created_at = now() - interval '3 hours' where usuario_id = ${ana.id}`;
  await leerPuntosMetas(db, ana);
  assert.equal((await leerSaldo(db, "c_ana")).total, 550);
});

test("lo armado sin pagar no se muestra, y con el plan queda guardado", async () => {
  const { db, usuario } = await base();
  const ana = await usuario("ana");
  assert.equal((await guardarBorradores(db, ana, [leer, llamar, { ...leer, titulo: "Otro libro" }])).ok, true);
  let e = await leerEstado(db, ana, HOY);
  assert.equal(e.items.length, 0);
  assert.equal(e.borradores.length, 3, "sin límite al armar");
  assert.deepEqual(await activarBorradores(db, ana, HOY), [], "sin plan no se activa");

  assert.equal((await guardarBorradores(db, ana, [leer, llamar])).ok, true);
  assert.equal((await leerEstado(db, ana, HOY)).borradores.length, 2, "reemplaza lo anterior");
  assert.deepEqual(await guardarBorradores(db, ana, [{ tipo: "x" }]), { ok: false, error: "datos-invalidos" });
  assert.equal((await leerEstado(db, ana, HOY)).borradores.length, 2, "lo que no vale no borra lo armado");

  await aplicarPagoMetas(db, tx(cobro(ana, "personal")));
  const activados = await activarBorradores(db, ana, HOY);
  assert.equal(activados.length, 2);
  e = await leerEstado(db, ana, HOY);
  assert.equal(e.items.length, 2);
  assert.equal(e.borradores.length, 0);
  assert.deepEqual(await activarBorradores(db, ana, HOY), []);

  assert.equal((await guardarBorradores(db, ana, [])).ok, true);
  assert.equal((await leerEstado(db, ana, HOY)).items.length, 2, "vaciar no toca lo ya guardado");
});

test("lo armado sin pagar no ocupa el cupo de lo que ya era gratis", async () => {
  const { db, usuario } = await base();
  const beto = await usuario("beto");
  await guardarBorradores(db, beto, [leer]);
  assert.equal((await crearItem(db, beto, leer, HOY)).ok, true);
});

test("lo armado sin pagar no impide traer lo que ya estaba guardado en el navegador", async () => {
  const { db, usuario } = await base();
  const caro = await usuario("caro");
  await guardarBorradores(db, caro, [llamar]);
  assert.equal((await importar(db, caro, { items: [leer] }, HOY)).ok, true);
  const e = await leerEstado(db, caro, HOY);
  assert.equal(e.items.length, 1);
  assert.equal(e.borradores.length, 1);
});

test("el código METAS50 cobra 14.950, vence el 31 y activa el plan", async () => {
  const { DESCUENTO, esCodigoDescuento, hayDescuento, faltaPara2027 } = await import("../src/lib/metas/catalogo.ts");
  assert.equal(esCodigoDescuento(" metas50 "), true);
  assert.equal(esCodigoDescuento("METAS5"), false);
  assert.equal(hayDescuento(Date.parse("2026-12-31T23:00:00-05:00")), true);
  assert.equal(hayDescuento(Date.parse("2027-01-01T00:00:01-05:00")), false);
  assert.equal(faltaPara2027("2026-12-30"), "Quedan 2 días para empezar 2027.");
  assert.equal(faltaPara2027("2026-12-31"), "Mañana empieza 2027.");
  assert.equal(faltaPara2027("2027-01-01"), "");

  const real = Date.now;
  Date.now = () => Date.parse("2026-12-30T12:00:00-05:00");
  try {
    const { db, usuario } = await base();
    const ana = await usuario("ana");
    const datos = { plan: "personal", regalo: false, usuarioId: ana, email: "a@b.co", volver: "https://x.test/", codigo: true };
    const url = urlCobroMetas(datos);
    const u = new URL(url);
    assert.equal(u.searchParams.get("amount-in-cents"), "1495000");
    assert.match(u.searchParams.get("reference"), /^mt_personal_codigo_[0-9a-f]{32}_[0-9a-f]{8}$/);
    assert.equal(u.searchParams.get("expiration-time"), new Date(DESCUENTO.hasta).toISOString());
    const firma = createHash("sha256").update(`${u.searchParams.get("reference")}1495000COP${u.searchParams.get("expiration-time")}secreto`).digest("hex");
    assert.equal(u.searchParams.get("signature:integrity"), firma);
    assert.equal(urlCobroMetas({ ...datos, plan: "pareja" }), null);
    assert.equal(urlCobroMetas({ ...datos, regalo: true }), null);

    assert.equal((await aplicarPagoMetas(db, tx(url, { amount_in_cents: 1494900 }))).estado, "monto-distinto");
    const r = await aplicarPagoMetas(db, tx(url, { amount_in_cents: 1495000 }));
    assert.equal(r.estado, "aplicado");
    assert.equal(r.codigo, true);
    assert.equal((await leerEstado(db, ana, HOY)).plan.id, "personal");

    Date.now = () => Date.parse("2027-01-02T12:00:00-05:00");
    assert.equal(urlCobroMetas(datos), null, "vencido no arma cobro");
    // Un precio normal no se puede pagar con lo del código.
    assert.equal((await aplicarPagoMetas(db, tx(cobro(ana, "personal"), { id: "2", amount_in_cents: 1495000 }))).estado, "monto-distinto");
  } finally {
    Date.now = real;
  }
});

test("lo escrito en la portada: la plata queda en pesos y sin cifra se pregunta", async () => {
  const { leerEscrita } = await import("../src/lib/metas/escrita.ts");
  assert.deepEqual(leerEscrita("Ahorrar 10 millones"), { tipo: "ahorro", meta: 10_000_000 });
  assert.deepEqual(leerEscrita("Ahorrar para un viaje"), { tipo: "ahorro", meta: 0 });
  assert.deepEqual(leerEscrita("Juntar 500 mil"), { tipo: "ahorro", meta: 500_000 });
  assert.deepEqual(leerEscrita("Ahorrar 3.600.000"), { tipo: "ahorro", meta: 3_600_000 });
  assert.deepEqual(leerEscrita("Leer 12 libros"), { tipo: "leer", meta: 12 });
  assert.deepEqual(leerEscrita("Ir al gimnasio 3 veces por semana"), { tipo: "ejercicio", meta: 156 });
  assert.deepEqual(leerEscrita("Visitar 3 pueblos"), { tipo: "propia", meta: 3 });
  assert.deepEqual(leerEscrita("Viajar en 2027"), { tipo: "propia", meta: 52 });
  assert.deepEqual(leerEscrita("Bajar 10 kilos"), { tipo: "propia", meta: 52 });
});

test("a medianoche se van Mañana empieza 2027, el 50% y METAS50", async () => {
  const { faltaPara2027, hayDescuento } = await import("../src/lib/metas/catalogo.ts");
  const { el31 } = await import("../src/lib/metas/rituales.ts");
  assert.equal(faltaPara2027("2026-12-31"), "Mañana empieza 2027.");
  assert.equal(faltaPara2027("2027-01-01"), "");
  assert.equal(hayDescuento(Date.parse("2026-12-31T23:59:00-05:00")), true);
  assert.equal(hayDescuento(Date.parse("2027-01-01T00:00:00-05:00")), false);
  assert.equal("2027-01-01" > el31("2027-01-01"), true);
});

test("códigos al compartir: cupo exacto, Personal gratis y Pareja a mitad de precio", async () => {
  const { entregarRegalo, quedanRegalos, esCodigoCompartido } = await import("../src/lib/metas/datos.ts");
  const { nuevoCodigo } = await import("../src/lib/metas/cobro.ts");
  const { db, usuario } = await base();
  const a = await entregarRegalo(db, 2, nuevoCodigo);
  const b = await entregarRegalo(db, 2, nuevoCodigo);
  assert.equal(await entregarRegalo(db, 2, nuevoCodigo), null, "ni uno más que los cupos");
  assert.equal(await quedanRegalos(db, 2), 0);
  assert.equal(await esCodigoCompartido(db, a.toLowerCase()), true);
  assert.equal(await esCodigoCompartido(db, "M27 ZZZZ ZZZZ"), false);

  const ana = await usuario("ana");
  assert.equal((await canjear(db, ana, a, "2026-12-31")).ok, true);
  assert.equal((await leerEstado(db, ana, "2026-12-31")).plan.id, "personal");
  const beto = await usuario("beto");
  assert.equal((await canjear(db, beto, a, "2026-12-31")).ok, false, "un código es para una persona");

  const real = Date.now;
  Date.now = () => Date.parse("2026-12-31T12:00:00-05:00");
  try {
    const url = new URL(urlCobroMetas({ plan: "pareja", regalo: false, usuarioId: beto, email: "b@x.co", volver: "https://x.test/", compartido: true }));
    assert.equal(url.searchParams.get("amount-in-cents"), String(PLANES.pareja.centavos / 2));
    const referencia = url.searchParams.get("reference");
    const t = { id: "9-9", reference: referencia, status: "APPROVED", currency: "COP", amount_in_cents: PLANES.pareja.centavos / 2 };
    assert.equal((await aplicarPagoMetas(db, { ...t, amount_in_cents: 100 })).estado, "monto-distinto");
    assert.equal((await aplicarPagoMetas(db, t)).estado, "aplicado");
    assert.equal(urlCobroMetas({ plan: "pareja", regalo: true, usuarioId: beto, email: "b@x.co", volver: "https://x.test/", compartido: true }), null);
    Date.now = () => Date.parse("2027-01-06T00:00:00-05:00");
    assert.equal(urlCobroMetas({ plan: "familia", regalo: false, usuarioId: beto, email: "b@x.co", volver: "https://x.test/", compartido: true }), null);
  } finally {
    Date.now = real;
  }
  assert.ok(b);
});

test("un pedido repetido del código gratis recibe el mismo y no gasta otro cupo", async () => {
  const { entregarRegalo, quedanRegalos } = await import("../src/lib/metas/datos.ts");
  const { codigoDeIntento } = await import("../src/lib/metas/cobro.ts");
  const { db } = await base();
  const mio = codigoDeIntento("a".repeat(32));
  assert.match(mio, /^M27 [A-Z0-9]{4} [A-Z0-9]{4}$/);
  assert.notEqual(mio, codigoDeIntento("b".repeat(32)));
  assert.equal(await entregarRegalo(db, 2, () => mio), mio);
  assert.equal(await entregarRegalo(db, 2, () => mio), mio);
  assert.equal(await quedanRegalos(db, 2), 1);
  const otro = codigoDeIntento("b".repeat(32));
  assert.equal(await entregarRegalo(db, 2, () => otro), otro);
  assert.equal(await entregarRegalo(db, 2, () => mio), mio, "con los cupos llenos, el que ya lo tenía lo recupera");
  assert.equal(await entregarRegalo(db, 2, () => codigoDeIntento("c".repeat(32))), null);
});
