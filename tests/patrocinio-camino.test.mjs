// Caminos patrocinados: solicitud, semana apartada, pago con Wompi, vigencia, cifras y puntos. Contra PGlite.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import * as C from "../src/lib/patrocinio-camino.ts";
import { finDeSemana, PROPIAS, semanasDisponibles } from "../src/data/patrocinio-camino.ts";

const base = async () => {
  const pg = new PGlite();
  for (const f of readdirSync("db").filter((f) => f.endsWith(".sql")).sort()) {
    await pg.exec(readFileSync(`db/${f}`, "utf8").replace(/create extension[^;]*;/gi, ""));
  }
  await pg.exec(readFileSync("db/037_patrocinios_camino.sql", "utf8")); // se puede correr dos veces
  const db = async (partes, ...valores) => (await pg.query(partes.reduce((t, p, i) => t + "$" + i + p), valores)).rows;
  let n = 0;
  const usuario = async () => {
    const letra = String.fromCharCode(97 + n++);
    return (await db`insert into usuarios (clerk_user_id, email) values (${`u_${letra}`}, ${`${letra}@correo.co`}) returning id`)[0].id;
  };
  return { db, usuario };
};
const campos = (o) => ({ get: (n) => o[n] ?? null });
const HOY = "2026-12-25";
const solicitud = (extra = {}) => campos({
  camino: "tus-cifras", semana: "2027-01-04", marca: "Café Ruiz", frase: "Pide tu café.", enlace: "https://cafe.co", contacto: "Marta",
  correo: "Marta@cafe.co", autorizo: "on", ...extra,
});
const leer = (extra) => C.leerSolicitudCamino(solicitud(extra), ["tus-cifras", "reuniones"], HOY);

test("las semanas empiezan en lunes, desde el 4 de enero, con días para revisar", () => {
  assert.deepEqual(semanasDisponibles(HOY).slice(0, 3), ["2027-01-04", "2027-01-11", "2027-01-18"]);
  assert.equal(semanasDisponibles("2027-01-01")[0], "2027-01-04");
  assert.equal(semanasDisponibles("2027-01-02")[0], "2027-01-11");
  assert.equal(finDeSemana("2027-01-04"), "2027-01-10");
  assert.deepEqual(Object.keys(PROPIAS), ["consulta-a-propuesta", "excel-con-ia", "asistente-documentos", "decisiones-diarias"]);
});

test("la solicitud se valida", () => {
  assert.equal(leer().bien, true);
  assert.equal(leer().datos.correo, "marta@cafe.co");
  const mal = (x) => Object.keys(leer(x).errores);
  assert.deepEqual(mal({ camino: "claude" }), ["camino"]);
  assert.deepEqual(mal({ semana: "2027-01-05" }), ["semana"]);
  assert.deepEqual(mal({ enlace: "javascript:alert(1)" }), ["enlace"]);
  assert.deepEqual(mal({ autorizo: undefined }), ["autorizo"]);
});

test("aceptar aparta la semana, Wompi la confirma y la anulación la libera", async () => {
  const { db } = await base();
  const a = await C.guardarSolicitudCamino(db, leer().datos);
  const b = await C.guardarSolicitudCamino(db, leer({ marca: "Otra" }).datos);
  assert.equal(await C.aceptarSolicitud(db, a), "");
  assert.match(await C.aceptarSolicitud(db, b), /ya tiene patrocinador/);
  assert.equal(await C.aceptarSolicitud(db, a), "Esa solicitud ya se atendió.");
  assert.equal((await C.semanasOcupadas(db)).has("tus-cifras 2027-01-04"), true);
  assert.equal(await C.patrocinioVigente(db, "tus-cifras", "2027-01-05"), undefined, "sin pago no se abre");

  const t = (extra = {}) => ({ id: "tx1", reference: C.referenciaCamino(a), status: "APPROVED", currency: "COP", amount_in_cents: 5_000_000, ...extra });
  assert.equal(await C.aplicarPagoCamino(db, t({ amount_in_cents: 100 })), "sin-cambio");
  assert.equal(await C.aplicarPagoCamino(db, t({ currency: "USD" })), "monto-distinto");
  assert.equal(await C.aplicarPagoCamino(db, t({ status: "DECLINED" })), "sin-aprobar");
  assert.equal(await C.aplicarPagoCamino(db, t({ reference: "pt_x" })), "referencia-ajena");
  assert.equal(await C.aplicarPagoCamino(db, t()), "pagado");
  assert.equal(await C.aplicarPagoCamino(db, t()), "sin-cambio");
  for (const [dia, abierto] of [["2027-01-03", false], ["2027-01-04", true], ["2027-01-10", true], ["2027-01-11", false]]) {
    assert.equal(Boolean(await C.patrocinioVigente(db, "tus-cifras", dia)), abierto, dia);
  }
  assert.equal(await C.descartarCamino(db, a), false, "uno pagado no se cancela desde el panel");
  assert.equal(await C.aplicarPagoCamino(db, t({ status: "VOIDED" })), "anulado");
  assert.equal(await C.patrocinioVigente(db, "tus-cifras", "2027-01-05"), undefined);
  assert.equal(await C.aceptarSolicitud(db, b), "", "la semana quedó libre");
});

test("una propia no se cobra, y el informe suma sin datos de personas", async () => {
  const { db } = await base();
  const propia = campos({ camino: "reuniones", semana: "2027-01-04", marca: "Propuesta Express", frase: "Arma propuestas.", enlace: "https://lucirme.com/propuesta-express" });
  assert.equal(await C.crearPropia(db, propia, ["reuniones"]), "");
  assert.match(await C.crearPropia(db, propia, ["reuniones"]), /ya tiene patrocinador/);
  const p = await C.patrocinioVigente(db, "reuniones", "2027-01-06");
  assert.equal(p.propia, true);
  for (let i = 0; i < 3; i++) await C.anotarCifra(db, p.id, "abrio");
  await C.anotarCifra(db, p.id, "paso", 2);
  const informe = await C.leerInforme(db, p.informe);
  assert.deepEqual([informe.abrio, informe.paso(2), informe.paso(1), informe.clic], [3, 1, 0, 0]);
  assert.equal(await C.leerInforme(db, "0".repeat(32)), undefined);
});

test("terminar en la semana patrocinada suma 150 una sola vez", async () => {
  const { db, usuario } = await base();
  const total = async (u) => (await db`select coalesce(sum(puntos), 0)::int as n from avance_eventos where usuario_id = ${u}`)[0].n;
  const anotar = (u, dia) => db`insert into avance_eventos (usuario_id, clave, tipo, slug, dia, puntos) values (${u}, 'camino:tus-cifras', 'camino', 'tus-cifras', ${dia}, 50)`;
  const nueva = await usuario(), enLaSemana = await usuario(), antes = await usuario();
  await anotar(enLaSemana, "2027-01-05");
  await anotar(antes, "2026-12-28");
  for (const u of [nueva, enLaSemana, antes]) {
    assert.equal(await C.premiarCaminoPatrocinado(db, u, "tus-cifras", "2027-01-04", "2027-01-06"), true);
    assert.equal(await C.premiarCaminoPatrocinado(db, u, "tus-cifras", "2027-01-04", "2027-01-07"), false);
  }
  assert.deepEqual([await total(nueva), await total(enLaSemana), await total(antes)], [150, 150, 50]);
});

test("sin la tabla no hay patrocinios ni falla nada", async () => {
  const db = async () => [{ hay: false }];
  assert.deepEqual(await C.recientes(db), []);
  assert.equal(await C.aplicarPagoCamino(db, { reference: C.referenciaCamino("11111111-1111-1111-1111-111111111111") }), "sin-tabla");
});

test("en vista previa no se abre un checkout con la llave de producción", () => {
  const antes = { ...process.env };
  try {
    Object.assign(process.env, { WOMPI_LLAVE_PUBLICA: "pub_prod_x", WOMPI_SECRETO_INTEGRIDAD: "s", VERCEL_ENV: "preview" });
    assert.equal(C.urlPagoCamino({ id: "a", montoCop: 50000, correo: "" }, "https://x.co"), null);
    process.env.VERCEL_ENV = "production";
    const u = new URL(C.urlPagoCamino({ id: "11111111-1111-1111-1111-111111111111", montoCop: 50000, correo: "a@b.co" }, "https://x.co"));
    assert.equal(u.searchParams.get("amount-in-cents"), "5000000");
    assert.equal(u.searchParams.get("currency"), "COP");
    const ref = u.searchParams.get("reference");
    assert.match(ref, /^pc_/);
    assert.equal(u.searchParams.get("signature:integrity"), createHash("sha256").update(`${ref}5000000COPs`).digest("hex"));
  } finally {
    process.env = antes;
  }
});
