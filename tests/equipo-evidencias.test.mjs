// Pruebas del corte D de LuciRMe Teams: evidencia con minutos, validación por el líder o el líder de área,
// caso de la semana y lectura de la semana, contra PGlite.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import * as E from "../src/lib/equipos.ts";
import * as X from "../src/lib/empresas.ts";
import * as V from "../src/lib/equipo-evidencias.ts";

const PABLO = { email: "admin@prueba.co" };
const ANA = { email: "ana@ferreteria.co" };
const LUZ = { email: "luz@ferreteria.co" };
const RAUL = { email: "raul@ferreteria.co" };
const INES = { email: "ines@ferreteria.co" };
const EMPRESA = { empresa: "Ferretería", nombre: "Ana", cargo: "Gerente", personas: "8", pais: "Colombia", plan: "autonomo" };
const EV = { que: "Armé las cotizaciones con una plantilla en Gemini", antesDespues: "Antes 30 minutos por cotización, ahora 8", minutos: "120", mejora: "4", enlace: "" };

const preparar = async () => {
  const pg = new PGlite();
  for (const m of ["012_equipos.sql", "016_equipo_sesiones.sql", "017_empresas_teams.sql", "018_equipo_invitar.sql", "019_equipo_cobro.sql", "020_equipo_evidencias.sql", "021_plan_ajustes.sql"]) {
    const sql = readFileSync(new URL(`../db/${m}`, import.meta.url), "utf8");
    await pg.exec(sql);
    await pg.exec(sql);
  }
  const db = async (partes, ...valores) => (await pg.query(partes.reduce((s, x, i) => s + "$" + i + x), valores)).rows;
  await db`insert into portal_admins values (${PABLO.email})`;
  const id = (await X.crearEmpresa(db, ANA, EMPRESA)).id;
  assert.ok((await X.activarEmpresa(db, PABLO, id, "2099-12-31")).ok);
  const sumar = async (email, nombre, rol, area) => {
    const [m] = await db`insert into equipo_miembros (equipo_id, email, nombre, rol, area, primer_ingreso_at, ultimo_ingreso_at)
      values (${id}, ${email}, ${nombre}, ${rol}, ${area}, now(), now()) returning id`;
    return m.id;
  };
  await db`update equipo_miembros set primer_ingreso_at = now(), ultimo_ingreso_at = now() where email = ${ANA.email}`;
  await sumar(LUZ.email, "Luz", "lider-area", "ventas");
  await sumar(RAUL.email, "Raúl", "integrante", "ventas");
  await sumar(INES.email, "Inés", "integrante", "operaciones");
  return { db, id };
};

test("subir una evidencia pide los cinco datos y un enlace https si lo hay", async () => {
  const { db, id } = await preparar();
  assert.equal((await V.subirEvidencia(db, RAUL, id, { ...EV, minutos: "abc" })).ok, false);
  assert.equal((await V.subirEvidencia(db, RAUL, id, { ...EV, mejora: "6" })).ok, false);
  assert.equal((await V.subirEvidencia(db, RAUL, id, { ...EV, enlace: "http://inseguro.co" })).ok, false);
  assert.equal((await V.subirEvidencia(db, { email: "nadie@x.co" }, id, EV)).ok, false);
  assert.ok((await V.subirEvidencia(db, RAUL, id, { ...EV, enlace: "https://docs.google.com/x" })).ok);
  const v = await V.verEvidencias(db, RAUL, id);
  assert.equal(v.mias.length, 1);
  assert.equal(v.mias[0].estado, "por-revisar");
  assert.equal(v.mias[0].area, "ventas");
  assert.equal(v.revisor, false);
});

test("valida el líder de su área o el líder; nadie la propia; devolver pide motivo y se corrige", async () => {
  const { db, id } = await preparar();
  const r = (await V.subirEvidencia(db, RAUL, id, EV)).id;
  const i = (await V.subirEvidencia(db, INES, id, EV)).id;
  const l = (await V.subirEvidencia(db, LUZ, id, EV)).id;
  assert.deepEqual((await V.verEvidencias(db, LUZ, id)).porRevisar.map((e) => e.id), [r], "Luz solo ve lo de ventas que no es suyo");
  assert.equal((await V.revisarEvidencia(db, LUZ, id, i, "validar")).error, "sin-permiso", "Inés es de operaciones");
  assert.equal((await V.revisarEvidencia(db, LUZ, id, l, "validar")).error, "sin-permiso", "la propia no");
  assert.equal((await V.revisarEvidencia(db, RAUL, id, i, "validar")).error, "sin-permiso");
  assert.equal((await V.revisarEvidencia(db, LUZ, id, r, "devolver", "")).ok, false);
  assert.ok((await V.revisarEvidencia(db, LUZ, id, r, "devolver", "Falta el antes")).ok);
  assert.equal((await V.verEvidencias(db, RAUL, id)).mias[0].nota, "Falta el antes");
  assert.ok((await V.corregirEvidencia(db, RAUL, id, r, { ...EV, antesDespues: "Antes 40 minutos, ahora 10" })).ok);
  assert.ok((await V.revisarEvidencia(db, LUZ, id, r, "validar")).ok);
  assert.ok((await V.revisarEvidencia(db, ANA, id, i, "validar")).ok, "el líder valida cualquier área");
  assert.ok((await V.revisarEvidencia(db, ANA, id, l, "validar")).ok, "y la del líder de área");
  const propia = (await V.subirEvidencia(db, ANA, id, EV)).id;
  assert.equal((await V.verEvidencias(db, ANA, id)).mias.find((e) => e.id === propia).estado, "validada", "la del líder entra validada");
});

test("caso de la semana: solo validada, uno por semana, y lo ve todo el equipo", async () => {
  const { db, id } = await preparar();
  const r = (await V.subirEvidencia(db, RAUL, id, EV)).id;
  const i = (await V.subirEvidencia(db, INES, id, EV)).id;
  assert.equal((await V.elegirCaso(db, ANA, id, r)).ok, false, "todavía no está validada");
  await V.revisarEvidencia(db, ANA, id, r, "validar");
  await V.revisarEvidencia(db, ANA, id, i, "validar");
  assert.equal((await V.elegirCaso(db, RAUL, id, r)).error, "sin-permiso");
  assert.equal((await V.elegirCaso(db, LUZ, id, i)).error, "sin-permiso", "Luz no elige fuera de su área");
  assert.ok((await V.elegirCaso(db, LUZ, id, r)).ok);
  assert.equal((await V.verEvidencias(db, INES, id)).caso.id, r);
  assert.ok((await V.elegirCaso(db, ANA, id, i)).ok);
  assert.equal((await V.verEvidencias(db, RAUL, id)).caso.id, i, "elegir otro la misma semana lo reemplaza");
  assert.equal(V.lunesDe(new Date("2026-12-16T15:00:00Z")), "2026-12-14");
  assert.equal(V.lunesDe(new Date("2026-12-14T03:00:00Z")), "2026-12-07", "a las 10 de la noche del domingo en Bogotá sigue la semana anterior");
});

test("lectura de la semana: horas de lo validado, quién está quieto y una sola acción", async () => {
  const { db, id } = await preparar();
  assert.equal(await V.lecturaSemana(db, LUZ, id), undefined, "solo el líder");
  let l = await V.lecturaSemana(db, ANA, id);
  assert.equal(l.horas, 0);
  assert.deepEqual(l.quietas.map((q) => `${q.nombre} ${q.motivo}`).sort(), ["Inés sin-evidencia", "Luz sin-evidencia", "Raúl sin-evidencia"]);
  assert.equal(l.accion.tipo, "evidencia");
  const r = (await V.subirEvidencia(db, RAUL, id, EV)).id;
  l = await V.lecturaSemana(db, ANA, id);
  assert.equal(l.accion.tipo, "revisar");
  await V.revisarEvidencia(db, ANA, id, r, "validar");
  await db`update equipo_miembros set ultimo_ingreso_at = now() - interval '20 days' where email = ${INES.email}`;
  await db`insert into equipo_miembros (equipo_id, email, nombre, rol) values (${id}, 'nuevo@ferreteria.co', 'Nuevo', 'integrante')`;
  l = await V.lecturaSemana(db, ANA, id);
  assert.equal(l.horas, V.horasAlMes(120));
  assert.equal(l.horas, 9);
  assert.equal(l.accion.tipo, "invitar");
  assert.match(l.accion.texto, /Nuevo/);
  assert.ok(l.quietas.some((q) => q.nombre === "Inés" && q.motivo === "sin-entrar-14"));
  assert.deepEqual(l.porArea.find((a) => a.area === "ventas"), { area: "ventas", nombre: "Ventas", personas: 2, validadas: 1, horas: 9 });
});

test("el líder de área hace las tareas de integrante", () => {
  assert.equal(E.ROLES["lider-area"], "Líder de área");
});
