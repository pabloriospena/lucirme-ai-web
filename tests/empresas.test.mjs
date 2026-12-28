// Pruebas de LuciRMe Teams para empresas, corte A, contra un Postgres real en memoria (PGlite).
// La IA se reemplaza por funciones de prueba. Gemini no se llama desde aquí.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import * as E from "../src/lib/equipos.ts";
import * as X from "../src/lib/empresas.ts";
import * as IA from "../src/lib/plan-ia.ts";

const PABLO = { email: "admin@prueba.co" };
const ANA = { email: "ana@empresa.co" };
const OTRO = { email: "otro@b.co" };
const TAREAS = [{ clave: "uno", titulo: "Uno", rol: "lider", modo: "una", revision: false, instrucciones: "x", listoCuando: "x", campos: [] }];

const preparar = async () => {
  const pg = new PGlite();
  for (const m of ["012_equipos.sql", "016_equipo_sesiones.sql", "017_empresas_teams.sql"]) {
    const sql = readFileSync(new URL(`../db/${m}`, import.meta.url), "utf8");
    await pg.exec(sql);
    await pg.exec(sql); // se puede correr dos veces
  }
  const db = async (partes, ...valores) => (await pg.query(partes.reduce((s, x, i) => s + "$" + i + x), valores)).rows;
  await db`insert into portal_admins values (${PABLO.email})`;
  await db`insert into equipo_plantillas (slug, titulo, intro, tareas, publicada) values ('base', 'Base', 'Intro', ${JSON.stringify(TAREAS)}::jsonb, true)`;
  return { pg, db };
};

const EMPRESA = { empresa: "Ferretería Ana", nombre: "Ana", cargo: "Gerente", personas: "8", pais: "Colombia", plan: "autonomo" };
const BLOQUE1 = { sector: "comercial", queHace: "Vendemos herramientas: a constructoras (y a hogares)", web: "ferreteria.co" };

// Gemini de mentira: devuelve un plan con cosas que no deben pasar el filtro.
const respuestaIA = {
  contexto: "Ferretería Ana vende herramientas — a constructoras.",
  iniciativas: [
    { area: "ventas", titulo: "Cotizaciones con \"IA\"", tarea: "Cotizar", tiempoHoy: "6 horas", como: "Usar Gemini (con plantilla).", fase: "exploracion" },
    { area: "inventada", titulo: "No vale", tarea: "", tiempoHoy: "", como: "x", fase: "piloto" },
    { area: "finanzas", titulo: "Gastos", tarea: "Resumen", tiempoHoy: "2 horas", como: "Ordenar el extracto", fase: "fase-falsa" },
    { area: "operaciones", titulo: "Informe", tarea: "Informe", tiempoHoy: "3 horas", como: "Con datos", fase: "piloto" },
  ],
  proyectos: [{ slug: "base", fase: "exploracion", por: "Contexto" }, { slug: "inventado", fase: "piloto", por: "x" }],
  conectores: [{ clave: "google-workspace", por: "Docs" }, { clave: "falso", por: "x" }],
  primeraVictoria: "Cada persona cotiza una vez con la IA.",
};
const fetchFalso = (cuerpo, status = 200) => async () => ({
  ok: status === 200, status,
  json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(cuerpo) }] } }] }),
});

const crearYContar = async (db, p = ANA) => {
  const r = await X.crearEmpresa(db, p, EMPRESA);
  assert.ok(r.ok);
  assert.ok((await X.guardarBloque(db, p, r.id, 1, BLOQUE1)).ok);
  assert.ok((await X.guardarBloque(db, p, r.id, 2, { ia: "gemini", planIa: "equipo", herramientas: ["google-workspace", "no-existe"] })).ok);
  assert.ok((await X.guardarBloque(db, p, r.id, 3, { tarea_ventas: "Cotizaciones, 6 horas a la semana", tarea_inventada: "x" })).ok);
  assert.ok((await X.guardarBloque(db, p, r.id, 4, {}, true)).ok);
  assert.ok((await X.guardarBloque(db, p, r.id, 5, { meta: "Cotizar en una hora", lider_nombre_ventas: "Raúl", lider_correo_ventas: "RAUL@empresa.co" })).ok);
  return r.id;
};

test("una empresa crea su cuenta, cuenta lo suyo, recibe el plan y lo aprueba", async () => {
  const { db } = await preparar();
  const id = await crearYContar(db);
  const e = await X.verEmpresa(db, ANA, id);
  assert.equal(e.estado, "prueba");
  assert.equal(e.plan, "autonomo");
  assert.ok(e.terminado);
  assert.deepEqual(e.onboarding.herramientas, ["google-workspace"]);
  assert.deepEqual(Object.keys(e.onboarding.tareas), ["ventas"]);
  assert.equal(e.onboarding.lideres.ventas.correo, "raul@empresa.co");
  assert.equal(e.onboarding.web, "https://ferreteria.co/");
  assert.equal((await E.accesoEquipo(db, ANA, id)).rol, "lider");

  const r = await X.armarPlan(db, ANA, id, (c) => IA.armarConGemini(c, { apiKey: "x", fetch: fetchFalso(respuestaIA) }));
  assert.deepEqual(r, { ok: true, origen: "ia" });
  const plan = (await X.verEmpresa(db, ANA, id)).planIa;
  assert.equal(plan.estado, "borrador");
  assert.equal(plan.datos.iniciativas.length, 2, "solo pasan las iniciativas con área y fase válidas");
  assert.equal(plan.datos.iniciativas[0].titulo, "Cotizaciones con IA");
  assert.ok(!/[()"—:]/.test(plan.datos.iniciativas[0].como + plan.datos.contexto));
  assert.deepEqual(plan.datos.proyectos.map((p) => p.slug), ["base"]);
  assert.deepEqual(plan.datos.conectores.map((p) => p.clave), ["google-workspace"]);

  // Nada llega al equipo hasta aprobar.
  assert.equal((await E.verEquipo(db, ANA, id)).proyectos.length, 0);
  assert.ok((await X.aprobarPlan(db, ANA, id)).ok);
  assert.equal((await E.verEquipo(db, ANA, id)).proyectos.length, 1);
  // Aprobado, ya no se cambia ni se vuelve a armar.
  assert.deepEqual(await X.armarPlan(db, ANA, id, async () => { throw new Error("no debe llamarse"); }), { ok: false, error: "datos" });
  assert.deepEqual(await X.quitarIniciativa(db, ANA, id, plan.datos.iniciativas[0].id), { ok: false, error: "no-encontrado" });
  assert.deepEqual(await X.guardarBloque(db, ANA, id, 1, BLOQUE1), { ok: false, error: "datos" });
});

test("si Gemini falla o no hay llave, la empresa recibe el plan base por sector", async () => {
  const { db } = await preparar();
  const id = await crearYContar(db);
  for (const opciones of [{ apiKey: "x", fetch: fetchFalso({}, 500) }, { apiKey: "x", fetch: fetchFalso({ contexto: "" }) }]) {
    const c = { empresa: { nombre: "Ana", personas: 8, pais: "Colombia" }, onboarding: { tareas: { ventas: "Cotizar" }, ia: "claude" }, plantillas: [] };
    const a = await IA.armarConGemini(c, opciones);
    assert.equal(a.origen, "base");
    assert.equal(a.plan.iniciativas[0].area, "ventas");
    assert.match(a.plan.iniciativas[0].como, /Claude/);
  }
  const sinLlave = await IA.armarConGemini({ empresa: { nombre: "A", personas: 1, pais: "Perú" }, onboarding: {}, plantillas: [] }, { apiKey: "" });
  assert.equal(sinLlave.origen, "base");
  assert.equal(sinLlave.plan.iniciativas.length, 2);

  const r = await X.armarPlan(db, ANA, id, (c) => IA.armarConGemini(c, { apiKey: "x", fetch: fetchFalso({}, 503) }));
  assert.deepEqual(r, { ok: true, origen: "base" });
  const plan = (await X.verEmpresa(db, ANA, id)).planIa;
  assert.equal(plan.origen, "base");
  assert.deepEqual(plan.datos.proyectos.map((p) => p.slug), ["base"]);
  assert.ok(plan.datos.contexto.includes("Ferretería Ana"));
});

test("el líder edita, quita, reordena y pide otra versión hasta 3 veces", async () => {
  const { db } = await preparar();
  const id = await crearYContar(db);
  await X.armarPlan(db, ANA, id, (c) => IA.armarConGemini(c, { apiKey: "x", fetch: fetchFalso(respuestaIA) }));
  const ver = async () => (await X.verEmpresa(db, ANA, id)).planIa;
  const [i1, i2] = (await ver()).datos.iniciativas;

  assert.ok((await X.editarIniciativa(db, ANA, id, i1.id, { titulo: "Nuevo", tarea: "t", tiempoHoy: "1 h", como: "c", fase: "piloto" })).ok);
  assert.deepEqual(await X.editarIniciativa(db, ANA, id, i1.id, { titulo: "", como: "c", fase: "piloto" }), { ok: false, error: "datos" });
  assert.equal((await ver()).datos.iniciativas[0].fase, "piloto");
  assert.ok((await X.moverFase(db, ANA, id, "piloto", "arriba")).ok);
  assert.deepEqual((await ver()).datos.fases.slice(0, 2), ["piloto", "exploracion"]);
  assert.deepEqual(await X.moverFase(db, ANA, id, "piloto", "arriba"), { ok: false, error: "datos" });
  assert.ok((await X.editarContexto(db, ANA, id, "Contexto propio")).ok);

  const otra = { area: "ventas", titulo: "Otra", tarea: "t", tiempoHoy: "", como: "Otra forma", fase: "adopcion" };
  const pedir = (c, plan, actual) => IA.otraIniciativaConGemini(c, plan, actual, { apiKey: "x", fetch: fetchFalso(otra) });
  for (let n = 0; n < 3; n++) assert.ok((await X.otraVersion(db, ANA, id, i2.id, pedir)).ok);
  assert.equal((await ver()).datos.iniciativas[1].titulo, "Otra");
  assert.equal((await ver()).datos.iniciativas[1].area, "operaciones", "la otra versión conserva el área");
  assert.equal((await ver()).regeneraciones, 3);
  assert.deepEqual(await X.otraVersion(db, ANA, id, i2.id, pedir), { ok: false, error: "sin-permiso" });
  assert.deepEqual(await X.armarPlan(db, ANA, id, async () => { throw new Error("no"); }), { ok: false, error: "sin-permiso" });

  // Si la IA no responde, se queda la anterior y no cuenta. Aquí ya no quedan, pero tampoco cambia nada.
  assert.ok((await X.quitarIniciativa(db, ANA, id, i2.id)).ok);
  assert.deepEqual(await X.quitarIniciativa(db, ANA, id, i1.id), { ok: false, error: "datos" }, "siempre queda una");
});

test("otra versión que falla no gasta una regeneración", async () => {
  const { db } = await preparar();
  const id = await crearYContar(db);
  await X.armarPlan(db, ANA, id, (c) => IA.armarConGemini(c, { apiKey: "x", fetch: fetchFalso(respuestaIA) }));
  const i = (await X.verEmpresa(db, ANA, id)).planIa.datos.iniciativas[0];
  const r = await X.otraVersion(db, ANA, id, i.id, (c, plan, actual) => IA.otraIniciativaConGemini(c, plan, actual, { apiKey: "x", fetch: fetchFalso({}, 500) }));
  assert.deepEqual(r, { ok: false, error: "datos" });
  assert.equal((await X.verEmpresa(db, ANA, id)).planIa.regeneraciones, 0);
});

test("otra empresa, un integrante y quien administra no leen ni cambian la bienvenida ni el plan", async () => {
  const { db } = await preparar();
  const id = await crearYContar(db);
  await X.armarPlan(db, ANA, id, (c) => IA.armarConGemini(c, { apiKey: "", fetch: fetchFalso({}) }));
  const otra = (await X.crearEmpresa(db, OTRO, { ...EMPRESA, empresa: "Otra" })).id;
  const noEsta = { ok: false, error: "no-encontrado" };
  for (const intruso of [OTRO, PABLO]) {
    assert.equal(await X.verEmpresa(db, intruso, id), undefined);
    assert.deepEqual(await X.guardarBloque(db, intruso, id, 1, BLOQUE1), noEsta);
    assert.deepEqual(await X.aprobarPlan(db, intruso, id), noEsta);
    assert.deepEqual(await X.editarContexto(db, intruso, id, "x"), noEsta);
    assert.deepEqual(await X.armarPlan(db, intruso, id, async () => { throw new Error("no"); }), noEsta);
  }
  assert.equal(await X.verEmpresa(db, ANA, otra), undefined);

  // Pablo ve en qué va cada empresa, sin lo que escribieron.
  const panel = await X.empresasParaAdmin(db, PABLO);
  assert.equal(panel.length, 2);
  assert.ok(!JSON.stringify(panel).includes("Cotizaciones"));
  assert.equal(await X.empresasParaAdmin(db, ANA), undefined);
});

test("en prueba no se suman personas hasta que Pablo activa la empresa", async () => {
  const { db } = await preparar();
  const id = (await X.crearEmpresa(db, ANA, EMPRESA)).id;
  const nueva = { correo: "raul@empresa.co", nombre: "Raúl", rol: "integrante" };
  assert.deepEqual(await E.agregarMiembro(db, ANA, id, nueva), { ok: false, error: "sin-permiso" });
  assert.deepEqual(await X.activarEmpresa(db, ANA, id, "2099-01-01"), { ok: false, error: "sin-permiso" });
  assert.ok((await X.activarEmpresa(db, PABLO, id, "2099-01-01")).ok);
  assert.ok((await E.agregarMiembro(db, ANA, id, nueva)).ok);
  assert.equal((await E.accesoEquipo(db, ANA, id)).hasta, "2099-01-01");
  // Un integrante no ve la empresa.
  assert.equal(await X.verEmpresa(db, { email: "raul@empresa.co" }, id), undefined);
  // Los equipos creados a mano siguen sumando personas como antes.
  const manual = (await E.crearEquipo(db, PABLO, { nombre: "CM", hasta: "2099-01-01", liderCorreo: "l@cm.co", liderNombre: "L" })).id;
  assert.ok((await E.agregarMiembro(db, { email: "l@cm.co" }, manual, nueva)).ok);
  assert.equal(await X.verEmpresa(db, { email: "l@cm.co" }, manual), undefined);
});

test("datos que no sirven y el tope de empresas por correo", async () => {
  const { db } = await preparar();
  for (const malo of [{ personas: "0" }, { pais: "Marte" }, { empresa: "" }, { plan: "gratis" }]) {
    assert.deepEqual(await X.crearEmpresa(db, ANA, { ...EMPRESA, ...malo }), { ok: false, error: "datos" });
  }
  assert.ok((await X.crearEmpresa(db, ANA, { ...EMPRESA, plan: "" })).ok, "se puede seguir sin elegir plan");
  for (let n = 1; n < X.MAX_EMPRESAS_POR_CORREO; n++) assert.ok((await X.crearEmpresa(db, ANA, EMPRESA)).ok);
  assert.deepEqual(await X.crearEmpresa(db, ANA, EMPRESA), { ok: false, error: "sin-permiso" });

  const id = (await X.crearEmpresa(db, OTRO, EMPRESA)).id;
  assert.deepEqual(await X.guardarBloque(db, OTRO, id, 2, {}), { ok: false, error: "datos" }, "primero el bloque 1");
  assert.deepEqual(await X.guardarBloque(db, OTRO, id, 1, {}, true), { ok: false, error: "datos" }, "el bloque 1 no se salta");
  assert.deepEqual(await X.guardarBloque(db, OTRO, id, 1, { sector: "x", queHace: "y" }), { ok: false, error: "datos" });
  assert.deepEqual(await X.armarPlan(db, OTRO, id, async () => { throw new Error("no"); }), { ok: false, error: "datos" }, "sin bloque 1 no hay plan");
  assert.ok((await X.guardarBloque(db, OTRO, id, 1, BLOQUE1)).ok);
  assert.deepEqual(await X.guardarBloque(db, OTRO, id, 5, { lider_correo_ventas: "no-es-correo" }), { ok: false, error: "datos" });
  // Con el acceso vencido se lee y no se escribe.
  await db`update equipos set acceso_hasta = '2000-01-01' where id = ${id}`;
  assert.deepEqual(await X.guardarBloque(db, OTRO, id, 2, {}), { ok: false, error: "vencido" });
  assert.ok(await X.verEmpresa(db, OTRO, id));
});

test("el camino desde el que llega la empresa queda guardado y llega al plan", async () => {
  const { db } = await preparar();
  const r = await X.crearEmpresa(db, ANA, { ...EMPRESA, camino: "Automatiza" });
  assert.ok(r.ok);
  assert.ok((await X.guardarBloque(db, ANA, r.id, 1, BLOQUE1)).ok);
  const e = await X.verEmpresa(db, ANA, r.id);
  assert.equal(e.onboarding.camino, "Automatiza");
  assert.match(IA.resumenEmpresa({ empresa: { nombre: e.nombre, personas: e.personas, pais: e.pais }, onboarding: e.onboarding, plantillas: [] }), /camino paso a paso Automatiza/);
});
