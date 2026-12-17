// Pruebas del corte E de LuciRMe Teams: ajustes de Pablo al plan Asíncrono, con Aceptar o Descartar del administrador.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import * as X from "../src/lib/empresas.ts";
import * as A from "../src/lib/plan-ajustes.ts";
import { cuerpoDeEventoTeams } from "../src/lib/medicion.ts";

const PABLO = { email: "admin@prueba.co" };
const ANA = { email: "ana@ferreteria.co" };
const RAUL = { email: "raul@ferreteria.co" };
const PLAN = {
  contexto: "Ferretería en Medellín.",
  iniciativas: [
    { id: "a", area: "ventas", titulo: "Cotizar con plantilla", tarea: "Cotizaciones", tiempoHoy: "5 horas", como: "Usen una plantilla.", fase: "exploracion" },
    { id: "b", area: "operaciones", titulo: "Informe semanal", tarea: "Informe", tiempoHoy: "3 horas", como: "Desde la hoja.", fase: "piloto" },
  ],
  fases: ["exploracion", "piloto", "adopcion", "optimizacion"], proyectos: [], conectores: [],
};

const preparar = async (plan = "asincrono") => {
  const pg = new PGlite();
  for (const m of ["012_equipos.sql", "016_equipo_sesiones.sql", "017_empresas_teams.sql", "018_equipo_invitar.sql", "019_equipo_cobro.sql", "020_equipo_evidencias.sql", "021_plan_ajustes.sql"]) {
    const sql = readFileSync(new URL(`../db/${m}`, import.meta.url), "utf8");
    await pg.exec(sql);
    await pg.exec(sql);
  }
  const db = async (partes, ...valores) => (await pg.query(partes.reduce((s, x, i) => s + "$" + i + x), valores)).rows;
  await db`insert into portal_admins values (${PABLO.email})`;
  const id = (await X.crearEmpresa(db, ANA, { empresa: "Ferretería", nombre: "Ana", cargo: "Gerente", personas: "8", pais: "Colombia", plan })).id;
  await db`insert into equipo_planes (equipo_id, datos, origen, estado) values (${id}, ${JSON.stringify(PLAN)}::jsonb, 'ia', 'aprobado')`;
  await db`insert into equipo_miembros (equipo_id, email, nombre, rol) values (${id}, ${RAUL.email}, 'Raúl', 'integrante')`;
  return { db, id };
};

test("solo Pablo ve el plan, y solo en planes con acompañamiento", async () => {
  const { db, id } = await preparar();
  assert.equal(await A.planParaAdmin(db, ANA, id), undefined);
  assert.equal((await A.planParaAdmin(db, PABLO, id)).plan.iniciativas.length, 2);
  assert.equal((await A.planesPorRevisar(db, PABLO)).length, 1);
  const autonomo = await preparar("autonomo");
  assert.equal(await A.planParaAdmin(autonomo.db, PABLO, autonomo.id), undefined, "en Autónomo Pablo no entra al plan");
  assert.equal((await A.planesPorRevisar(autonomo.db, PABLO)).length, 0);
});

test("Pablo sugiere, el administrador acepta y el plan cambia; descartar no cambia nada", async () => {
  const { db, id } = await preparar();
  assert.equal((await A.sugerirAjuste(db, PABLO, id, { iniciativa: "a", comentario: "" })).ok, false, "el comentario es obligatorio");
  assert.equal((await A.sugerirAjuste(db, PABLO, id, { iniciativa: "zzz", comentario: "x" })).ok, false);
  assert.equal((await A.sugerirAjuste(db, ANA, id, { comentario: "x" })).ok, false, "solo Pablo sugiere");
  assert.ok((await A.sugerirAjuste(db, PABLO, id, { iniciativa: "a", titulo: "Cotizar en 15 minutos", como: "Usen una plantilla.", fase: "piloto", comentario: "Empiecen por el piloto" })).ok);
  assert.ok((await A.sugerirAjuste(db, PABLO, id, { iniciativa: "b", titulo: "Informe semanal", como: "Desde la hoja.", fase: "piloto", comentario: "Esto déjenlo para después" })).ok);
  assert.ok((await A.sugerirAjuste(db, PABLO, id, { comentario: "Buen plan en general" })).ok);
  const lista = await A.ajustesDe(db, ANA, id);
  assert.equal(lista.length, 3);
  const [a, b, g] = lista;
  assert.equal(a.como, undefined, "lo que no cambia no se guarda como cambio");
  assert.equal(a.fase, "piloto");
  assert.equal(b.titulo, undefined);
  assert.equal(b.fase, undefined);
  assert.equal(await A.ajustesDe(db, RAUL, id), undefined, "un integrante no ve los ajustes");
  assert.equal((await A.resolverAjuste(db, RAUL, id, a.id, "aceptar")).ok, false);
  assert.ok((await A.resolverAjuste(db, ANA, id, a.id, "aceptar")).ok);
  assert.ok((await A.resolverAjuste(db, ANA, id, g.id, "descartar")).ok);
  assert.equal((await A.resolverAjuste(db, ANA, id, a.id, "aceptar")).ok, false, "ya está resuelto");
  const plan = (await X.verEmpresa(db, ANA, id)).planIa.datos;
  assert.equal(plan.iniciativas[0].titulo, "Cotizar en 15 minutos");
  assert.equal(plan.iniciativas[0].fase, "piloto");
  assert.equal(plan.iniciativas[1].titulo, "Informe semanal");
  const despues = await A.ajustesDe(db, ANA, id);
  assert.equal(despues[0].estado, "pendiente", "los pendientes van primero");
  assert.deepEqual((await A.planesPorRevisar(db, PABLO))[0], { ...(await A.planesPorRevisar(db, PABLO))[0], ajustes: 3, pendientes: 1 });
});

test("el evento de Teams va con el equipo como id y sin correo", () => {
  const c = cuerpoDeEventoTeams("plan_aprobado", "11111111-2222-4333-8444-555555555555", { plan: "asincrono" }, "ana@ferreteria.co");
  assert.equal(c.event, "plan_aprobado");
  assert.equal(c.distinct_id, "teams_11111111-2222-4333-8444-555555555555");
  assert.equal(c.properties.producto, "teams");
  assert.equal(c.properties.$groups.empresa, "11111111-2222-4333-8444-555555555555");
  assert.ok(!JSON.stringify(c).includes("ana@"));
});
