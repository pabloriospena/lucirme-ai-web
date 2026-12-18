// Sesiones de Premium (corte C): quién entra en vivo, quién ve la grabación, la próxima sesión sin fecha inventada,
// capítulos, casos y el panel de Pablo, contra PGlite con todas las migraciones.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import * as S from "../src/lib/sesiones.ts";

const base = async () => {
  const pg = new PGlite();
  for (const f of readdirSync("db").filter((f) => f.endsWith(".sql")).sort()) {
    await pg.exec(readFileSync(`db/${f}`, "utf8").replace(/create extension[^;]*;/gi, ""));
  }
  await pg.exec(readFileSync("db/025_sesiones_personas.sql", "utf8")); // se puede correr dos veces
  const db = async (partes, ...valores) => (await pg.query(partes.reduce((t, p, i) => t + "$" + i + p), valores)).rows;
  const usuario = async (c) => (await db`insert into usuarios (clerk_user_id, email) values (${c}, ${c + "@correo.co"}) returning id`)[0].id;
  return { db, usuario };
};
const datos = (x = {}) => ({
  slug: "sesion-uno", titulo: "Sesión uno", tema: "", tipo: "premium", fecha: "", hora: "", duracion: "60",
  enlace: "", grabacion: "", capitulos: "", recurso: "", resuelto: "", publicada: true, ...x,
});

test("quién entra en vivo y quién ve la grabación", () => {
  const nadie = { conSesion: false, premium: false }, cuenta = { conSesion: true, premium: false }, premium = { conSesion: true, premium: true };
  assert.equal(S.puedeEntrar({ tipo: "premium" }, cuenta), false);
  assert.equal(S.puedeEntrar({ tipo: "premium" }, premium), true);
  assert.equal(S.puedeEntrar({ tipo: "gratis" }, nadie), false);
  assert.equal(S.puedeEntrar({ tipo: "gratis" }, cuenta), true);
  assert.equal(S.puedeVerGrabacion(cuenta), false);
  assert.equal(S.puedeVerGrabacion(premium), true);
});

test("el momento de la sesión: sin fecha, antes, abierta 30 minutos antes y terminada", () => {
  const inicio = "2027-01-13T00:00:00.000Z";
  const s = { empiezaAt: inicio, duracionMin: 60 };
  assert.equal(S.momentoDe({ duracionMin: 60 }), "sin-fecha");
  assert.equal(S.momentoDe(s, new Date("2027-01-12T23:00:00Z")), "antes");
  assert.equal(S.momentoDe(s, new Date("2027-01-12T23:31:00Z")), "abierta");
  assert.equal(S.momentoDe(s, new Date("2027-01-13T00:59:00Z")), "abierta");
  assert.equal(S.momentoDe(s, new Date("2027-01-13T01:01:00Z")), "terminada");
});

test("capítulos desde texto y su marca", () => {
  assert.deepEqual(S.leerCapitulos("20:00 El prompt\n0:00 El caso\nsin hora\n1:02:05 Cierre"), [
    { segundo: 0, titulo: "El caso" }, { segundo: 1200, titulo: "El prompt" }, { segundo: 3725, titulo: "Cierre" },
  ]);
  assert.equal(S.marcaDe(3725), "1:02:05");
  assert.equal(S.marcaDe(75), "1:15");
});

test("el panel guarda sesiones con hora de Bogotá, valida y no inventa la próxima sin fecha", async () => {
  const { db } = await base();
  assert.equal((await S.guardarSesion(db, datos({ slug: "Mal Slug" }))).error, "slug");
  assert.equal((await S.guardarSesion(db, datos({ fecha: "2027-01-12" }))).error, "fecha");
  assert.equal((await S.guardarSesion(db, datos({ enlace: "http://x.co" }))).error, "enlace");
  assert.equal((await S.guardarSesion(db, datos({ grabacion: "../x.mp4" }))).error, "grabacion");
  assert.equal((await S.guardarSesion(db, datos({ tema: "Otro" }))).error, "tema");
  assert.ok((await S.guardarSesion(db, datos())).ok);
  let lista = await S.listarSesiones(db);
  assert.equal(S.proximaSesion(lista, new Date("2027-01-01T00:00:00Z")), undefined);
  assert.ok((await S.guardarSesion(db, datos({ fecha: "2027-01-12", hora: "19:00", enlace: "https://meet.google.com/abc", capitulos: "0:00 Inicio" }))).ok);
  lista = await S.listarSesiones(db);
  assert.equal(lista.length, 1);
  assert.equal(lista[0].empiezaAt, "2027-01-13T00:00:00.000Z"); // 7 p. m. de Bogotá
  assert.equal(lista[0].hayEnlace, true);
  assert.deepEqual(lista[0].capitulos, [{ segundo: 0, titulo: "Inicio" }]);
  assert.equal(S.proximaSesion(lista, new Date("2027-01-01T00:00:00Z")).slug, "sesion-uno");
  assert.ok((await S.guardarSesion(db, datos({ slug: "oculta", publicada: false }))).ok);
  assert.equal((await S.listarSesiones(db)).length, 1);
  assert.equal((await S.listarSesiones(db, false)).length, 2);
  assert.equal(await S.leerSesionPorSlug(db, "oculta"), undefined);
});

test("el enlace en vivo solo sale para quien puede y con la sesión abierta", async () => {
  const { db } = await base();
  await S.guardarSesion(db, datos({ fecha: "2027-01-12", hora: "19:00", enlace: "https://meet.google.com/abc" }));
  await S.guardarSesion(db, datos({ slug: "gratis", tipo: "gratis", fecha: "2027-01-12", hora: "19:00", enlace: "https://meet.google.com/xyz" }));
  const abierta = new Date("2027-01-13T00:10:00Z");
  const cuenta = { conSesion: true, premium: false }, premium = { conSesion: true, premium: true };
  assert.equal((await S.enlaceParaEntrar(db, "sesion-uno", cuenta, abierta)).error, "solo-premium");
  assert.equal((await S.enlaceParaEntrar(db, "sesion-uno", premium, new Date("2027-01-12T20:00:00Z"))).error, "antes");
  assert.equal((await S.enlaceParaEntrar(db, "sesion-uno", premium, abierta)).enlace, "https://meet.google.com/abc");
  assert.equal((await S.enlaceParaEntrar(db, "gratis", cuenta, abierta)).enlace, "https://meet.google.com/xyz");
  assert.equal((await S.enlaceParaEntrar(db, "gratis", { conSesion: false, premium: false }, abierta)).error, "sin-cuenta");
  assert.equal((await S.enlaceParaEntrar(db, "no-hay", premium, abierta)).error, "no-existe");
});

test("Premium para sesiones: Mi suscripción al día o un acceso de suscripción vigente", async () => {
  const { db, usuario } = await base();
  const ana = await usuario("ana"), leo = await usuario("leo"), eva = await usuario("eva");
  await db`insert into premium_personas (usuario_id, proveedor, pagado_hasta) values (${ana}, 'wompi', current_date + 10)`;
  await db`insert into contenidos (slug, tipo) values ('kit-evidencia', 'guia')`;
  await db`insert into derechos (usuario_id, contenido_slug, origen, referencia_externa) values (${leo}, 'kit-evidencia', 'suscripcion', 'polar:x')`;
  assert.equal(await S.esPremium(db, ana), true);
  assert.equal(await S.esPremium(db, leo), true);
  assert.equal(await S.esPremium(db, eva), false);
});

test("los casos: una línea, cinco al día", async () => {
  const { db, usuario } = await base();
  const ana = await usuario("ana");
  assert.equal((await S.enviarCaso(db, ana, "  ")).error, "texto");
  assert.equal((await S.enviarCaso(db, ana, "x".repeat(301))).error, "texto");
  for (let i = 0; i < 5; i++) assert.ok((await S.enviarCaso(db, ana, `Caso número ${i}`)).ok);
  assert.equal((await S.enviarCaso(db, ana, "Uno más")).error, "muchos");
  assert.equal((await S.casosRecientes(db)).length, 5);
});

test("las grabaciones pasadas se filtran por tema y la más reciente va primero", () => {
  const s = (slug, dia, tema, grabacion) => ({ id: slug, slug, titulo: slug, tipo: "premium", duracionMin: 60, hayEnlace: false, capitulos: [], publicada: true, empiezaAt: `${dia}T00:00:00.000Z`, tema, grabacion });
  const lista = [s("a", "2026-11-01", "Carrera y empleo", "a.mp4"), s("b", "2026-12-01", "Carrera y empleo"), s("c", "2026-12-05", "Presentar y comunicar", "c.mp4")];
  const ahora = new Date("2026-12-18T00:00:00Z");
  assert.deepEqual(S.sesionesPasadas(lista, undefined, ahora).map((x) => x.slug), ["c", "b", "a"]);
  assert.deepEqual(S.sesionesPasadas(lista, "Carrera y empleo", ahora).map((x) => x.slug), ["b", "a"]);
});
