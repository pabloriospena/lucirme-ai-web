// Caminos patrocinados: datos, pago con Wompi sin revisión previa, el freno y la devolución, vigencia, cifras y puntos.
// Contra PGlite.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import * as C from "../src/lib/patrocinio-camino.ts";
import { cierreDeSemana, finDeSemana, PROPIAS, semanasDisponibles } from "../src/data/patrocinio-camino.ts";

const base = async () => {
  const pg = new PGlite();
  for (const f of readdirSync("db").filter((f) => f.endsWith(".sql")).sort()) {
    await pg.exec(readFileSync(`db/${f}`, "utf8").replace(/create extension[^;]*;/gi, ""));
  }
  for (const f of ["039_patrocinios_camino", "040_patrocinios_camino_freno"]) await pg.exec(readFileSync(`db/${f}.sql`, "utf8")); // dos veces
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
  correo: "Marta@cafe.co", autorizo: "on", condiciones: "on", ...extra,
});
const leer = (extra) => C.leerSolicitudCamino(solicitud(extra), ["tus-cifras", "reuniones"], HOY);

test("las semanas empiezan en lunes, desde el 4 de enero, y se pagan hasta el viernes anterior", () => {
  assert.equal(cierreDeSemana("2027-01-11"), "2027-01-08");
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
  assert.deepEqual(mal({ condiciones: undefined }), ["condiciones"]);
});

const pago = (id, extra = {}) => ({ id: "tx1", reference: C.referenciaCamino(id), status: "APPROVED", currency: "COP", amount_in_cents: 5_000_000, ...extra });
const aplicar = async (db, t, hoy = HOY) => (await C.aplicarPagoCamino(db, t, hoy)).estado;
const abierto = async (db, dia) => Boolean(await C.patrocinioVigente(db, "tus-cifras", dia));
const ver = async (db, id) => (await C.patrocinioPorId(db, id));

test("el pago aparta la semana sin revisión y la anulación la libera", async () => {
  const { db } = await base();
  const a = await C.guardarSolicitudCamino(db, leer().datos);
  assert.equal((await C.semanasOcupadas(db)).size, 0, "sin pagar no aparta");
  assert.equal(await aplicar(db, pago(a, { amount_in_cents: 100 })), "sin-cambio");
  assert.equal(await aplicar(db, pago(a, { currency: "USD" })), "monto-distinto");
  assert.equal(await aplicar(db, pago(a, { status: "DECLINED" })), "sin-aprobar");
  assert.equal(await aplicar(db, pago(a, { reference: "pt_x" })), "referencia-ajena");
  const r = await C.aplicarPagoCamino(db, pago(a), HOY);
  assert.deepEqual([r.estado, r.solicitud.marca], ["pagado", "Café Ruiz"]);
  assert.equal((await C.semanasOcupadas(db)).has("tus-cifras 2027-01-04"), true);
  assert.equal(await aplicar(db, pago(a)), "sin-cambio", "el mismo aviso no cuenta dos veces");
  assert.equal(await aplicar(db, pago(a, { id: "tx2" })), "pago-repetido");
  for (const [dia, si] of [["2027-01-03", false], ["2027-01-04", true], ["2027-01-10", true], ["2027-01-11", false]]) {
    assert.equal(await abierto(db, dia), si, dia);
  }
  assert.equal(await C.descartarCamino(db, a), false, "uno pagado no se descarta");
  assert.equal(await aplicar(db, pago(a, { status: "VOIDED" })), "anulado");
  assert.equal(await abierto(db, "2027-01-05"), false);
  assert.equal((await ver(db, a)).devuelto, true);
  assert.equal((await C.semanasOcupadas(db)).size, 0, "la semana quedó libre");
});

test("el freno: se baja, deja de verse, libera la semana y se anota la devolución", async () => {
  const { db } = await base();
  const a = await C.guardarSolicitudCamino(db, leer().datos);
  assert.equal(await C.bajarCamino(db, a), false, "sin pago no hay nada que bajar");
  assert.equal(await C.marcarDevuelto(db, a), false);
  await aplicar(db, pago(a));
  assert.equal(await C.marcarDevuelto(db, a), false, "primero se baja");
  assert.equal(await C.bajarCamino(db, a), true);
  assert.equal(await C.bajarCamino(db, a), false);
  assert.equal(await abierto(db, "2027-01-05"), false);
  let p = await ver(db, a);
  assert.deepEqual([p.bajado, p.devuelto, p.pagoId], [true, false, "tx1"]);
  const b = await C.guardarSolicitudCamino(db, leer({ marca: "Otra" }).datos);
  assert.equal(await aplicar(db, pago(b, { id: "tx3" })), "pagado", "otra marca toma la semana");
  assert.equal(await aplicar(db, pago(a)), "sin-cambio", "el aviso repetido no lo vuelve a poner");
  assert.equal(await C.marcarDevuelto(db, a), true);
  assert.equal(await C.marcarDevuelto(db, a), false);
  p = await ver(db, a);
  assert.equal(p.devuelto, true);
});

test("un pago sin semana libre, tarde o de algo descartado queda para devolver y no se publica", async () => {
  const { db } = await base();
  const a = await C.guardarSolicitudCamino(db, leer().datos);
  const b = await C.guardarSolicitudCamino(db, leer({ marca: "Otra" }).datos);
  await aplicar(db, pago(a));
  assert.equal(await aplicar(db, pago(b, { id: "tx2" })), "sin-cupo");
  let p = await ver(db, b);
  assert.deepEqual([p.estado, p.pagado, p.devuelto], ["recibida", true, false]);
  assert.equal(await C.descartarCamino(db, b), false);
  assert.equal(await C.marcarDevuelto(db, b), true);
  const tarde = await C.guardarSolicitudCamino(db, leer({ semana: "2027-01-11" }).datos);
  assert.equal(await aplicar(db, pago(tarde, { id: "tx4" }), "2027-01-18"), "sin-cupo");
  const fuera = await C.guardarSolicitudCamino(db, leer({ semana: "2027-01-18" }).datos);
  assert.equal(await C.descartarCamino(db, fuera), true);
  assert.equal(await aplicar(db, pago(fuera, { id: "tx5" })), "sin-cupo");
  p = await ver(db, fuera);
  assert.equal(p.pagado, true, "vuelve a la lista para devolver");
});

test("el correo del pago dice qué pasó y qué hacer", async () => {
  const { db } = await base();
  const a = await C.guardarSolicitudCamino(db, leer().datos);
  const aviso = C.avisoDePago(await C.aplicarPagoCamino(db, pago(a), HOY), "Tus cifras", "tx1");
  assert.equal(aviso.asunto, "Patrocinio pagado: Café Ruiz");
  assert.match(aviso.detalle, /Tus cifras\. Del 4 de enero al 10 de enero\. Si no lo quieres, bájalo en el panel/);
  assert.equal(C.avisoDePago({ estado: "sin-cambio" }, "Tus cifras", "tx1"), null);
  const repetido = C.avisoDePago(await C.aplicarPagoCamino(db, pago(a, { id: "tx9" }), HOY), "Tus cifras", "tx9");
  assert.match(repetido.detalle, /transacción tx9/);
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
  assert.equal((await C.aplicarPagoCamino(db, { reference: C.referenciaCamino("11111111-1111-1111-1111-111111111111") })).estado, "sin-tabla");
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

test("una propia sigue hasta que una marca paga ese camino, y no le quita semanas a la venta", async () => {
  const { db } = await base();
  const propia = (camino) => campos({ camino, semana: "2026-12-28", marca: "Propuesta Express", frase: "Arma propuestas.", enlace: "https://lucirme.com/propuesta-express" });
  for (const c of ["tus-cifras", "reuniones"]) assert.equal(await C.crearPropia(db, propia(c), ["tus-cifras", "reuniones"]), "");
  const marca = async (camino, dia) => (await C.patrocinioVigente(db, camino, dia))?.marca ?? "";
  assert.equal(await marca("tus-cifras", "2026-12-27"), "");
  assert.equal(await marca("tus-cifras", "2027-03-15"), "Propuesta Express", "no tiene fecha de cierre");
  assert.equal((await C.semanasOcupadas(db)).has("tus-cifras 2027-01-04"), false);
  const a = await C.guardarSolicitudCamino(db, leer({ semana: "2027-01-11" }).datos);
  assert.equal(await aplicar(db, pago(a)), "pagado");
  assert.equal(await marca("tus-cifras", "2027-01-10"), "Propuesta Express", "hasta el día antes de la marca");
  assert.equal(await marca("tus-cifras", "2027-01-11"), "Café Ruiz");
  assert.equal(await marca("tus-cifras", "2027-01-18"), "", "la propia ya no vuelve");
  assert.equal(await marca("tus-cifras", "2027-03-15"), "");
  assert.equal(await marca("reuniones", "2027-03-15"), "Propuesta Express", "los otros caminos siguen");
  assert.equal(await C.bajarCamino(db, a), true);
  assert.equal(await marca("tus-cifras", "2027-01-12"), "Propuesta Express", "si la marca se baja, vuelve la propia");
});
