// Mapa de IA del equipo, corte 1. Contra un Postgres real en memoria (PGlite). Personas y equipos de mentira.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import * as M from "../src/lib/mapa-equipo.ts";
import * as A from "../src/lib/acceso-equipo.ts";
import * as E from "../src/lib/equipos.ts";
import { bloques, DE_TODOS, IA_BLOQUE, loQueNombra, PLANTILLA_BLOQUE } from "../src/data/mapa-bloques.ts";
import { demoMapa, leerMapaDemo } from "../src/data/equipo-demo.ts";

const leer = (n) => readFileSync(new URL(`../db/${n}`, import.meta.url), "utf8");
const ADMIN = { email: "admin@prueba.co" }, LIA = { email: "lia@a.co" }, VERA = { email: "vera@a.co" },
  RAUL = { email: "raul@a.co" }, OTRA = { email: "lider@b.co" };
const TAREAS = { ventas: "Armar cotizaciones y contestar WhatsApp", operaciones: "Actas de reunión y buscar en documentos" };

const preparar = async ({ tablas = true, plan = "aprobado" } = {}) => {
  const pg = new PGlite();
  for (const n of ["012_equipos.sql", "017_empresas_teams.sql", "018_equipo_invitar.sql", "020_equipo_evidencias.sql", ...(tablas ? ["036_mapa_equipo.sql"] : [])]) await pg.exec(leer(n));
  const db = async (partes, ...valores) => (await pg.query(partes.reduce((s, x, i) => s + "$" + i + x), valores)).rows;
  await db`insert into portal_admins values (${ADMIN.email})`;
  const equipo = async (nombre, gente) => {
    const [e] = await db`insert into equipos (nombre, acceso_hasta) values (${nombre}, '2099-01-01') returning id`;
    for (const [p, rol, area] of gente) await db`insert into equipo_miembros (equipo_id, email, nombre, rol, area) values (${e.id}, ${p.email}, ${p.email}, ${rol}, ${area})`;
    return e.id;
  };
  const a = await equipo("Equipo A", [[LIA, "lider", null], [VERA, "lider-area", "ventas"], [RAUL, "integrante", "operaciones"]]);
  const b = await equipo("Equipo B", [[OTRA, "lider", null]]);
  await db`insert into equipo_onboarding (equipo_id, datos, bloque) values (${a}, ${JSON.stringify({ tareas: TAREAS, ia: "claude" })}::jsonb, 6)`;
  const datos = { iniciativas: [{ area: "ventas", titulo: "Cotizaciones con una plantilla", tarea: "" }, { area: "operaciones", titulo: "Un tablero de entregas", tarea: "" }] };
  await db`insert into equipo_planes (equipo_id, datos, origen, estado) values (${a}, ${JSON.stringify(datos)}::jsonb, 'base', ${plan})`;
  return { db, a, b };
};
const columnas = (v) => [v.mapa.base, ...v.mapa.torres];
const enMapa = (v) => columnas(v).flatMap((c) => c.enMapa);
const sugeridos = (v) => columnas(v).flatMap((c) => c.sugeridos);
const huecos = (v) => columnas(v).flatMap((c) => c.huecos);
const torre = (v, area) => columnas(v).find((c) => c.area === area);

test("los bloques que nombran las reglas existen y no repiten dirección", () => {
  const slugs = new Set(bloques().map((b) => b.slug));
  const nombrados = [
    ...Object.values(IA_BLOQUE).map((x) => x.bloque), ...DE_TODOS.map((x) => x.bloque), ...Object.values(PLANTILLA_BLOQUE),
    ...loQueNombra("cotizar reunion excel cuadrar gastos correo documentos presentacion publicaciones video canva automatizar capacitar cargo").map((x) => x.bloque),
  ].filter(Boolean);
  for (const s of nombrados) assert.ok(slugs.has(s), s);
  assert.equal(slugs.size, bloques().length);
});

test("el mapa sale del plan aprobado, con 3 sugeridos, 1 recomendado y lo que no existe para solicitar", async () => {
  const { db, a } = await preparar();
  const v = await M.leerMapa(db, LIA, a);
  assert.deepEqual(enMapa(v).map((x) => [x.bloque.slug, x.area, x.origen]), [["consulta-a-propuesta", "ventas", "plan"]]);
  assert.equal(sugeridos(v).length, 3);
  assert.equal(sugeridos(v).filter((s) => s.recomendado).length, 1);
  assert.ok(sugeridos(v).some((s) => s.bloque.slug === "reuniones" && s.area === "operaciones" && s.por.includes("Actas de reunión")));
  assert.ok(huecos(v).some((h) => h.tema === "whatsapp" && h.area === "ventas" && h.etiqueta === "No lo tenemos aún"));
  // La iniciativa del plan sin camino no desaparece.
  assert.ok(huecos(v).some((h) => h.titulo === "Un tablero de entregas" && h.etiqueta === "Todavía sin bloque"));
});

test("un plan en borrador no llega al mapa", async () => {
  const { db, a } = await preparar({ plan: "borrador" });
  const v = await M.leerMapa(db, LIA, a);
  assert.equal(enMapa(v).length, 0);
});

test("otro equipo no ve ni cambia nada", async () => {
  const { db, a } = await preparar();
  assert.equal(await M.leerMapa(db, OTRA, a), undefined);
  assert.equal((await M.agregarBloque(db, OTRA, a, "reuniones")).error, "no-encontrado");
  assert.equal((await M.solicitarBloque(db, OTRA, a, { que: "algo", area: "base" })).error, "no-encontrado");
  assert.equal((await db`select count(*)::int as n from equipo_bloques`)[0].n, 0);
  assert.equal((await db`select count(*)::int as n from equipo_bloque_solicitudes`)[0].n, 0);
});

test("agregar y quitar un sugerido", async () => {
  const { db, a } = await preparar();
  assert.equal((await M.agregarBloque(db, LIA, a, "reuniones")).ok, true);
  let v = await M.leerMapa(db, LIA, a);
  assert.equal(enMapa(v).find((x) => x.bloque.slug === "reuniones").origen, "agregado");
  assert.ok(!sugeridos(v).some((s) => s.bloque.slug === "reuniones"));
  assert.equal(sugeridos(v).length, 3);
  // Lo del plan no se quita desde el mapa.
  assert.equal((await M.quitarBloque(db, LIA, a, "consulta-a-propuesta")).error, "sin-permiso");
  assert.equal((await M.quitarBloque(db, LIA, a, "reuniones")).ok, true);
  v = await M.leerMapa(db, LIA, a);
  assert.ok(!enMapa(v).some((x) => x.bloque.slug === "reuniones"));
  // Solo se agrega lo que está sugerido.
  assert.equal((await M.agregarBloque(db, LIA, a, "antigravity")).error, "sin-permiso");
});

test("uno apartado no vuelve en 30 días", async () => {
  const { db, a } = await preparar();
  assert.equal((await M.descartarBloque(db, LIA, a, "reuniones", "porque-si")).error, "datos");
  assert.equal((await M.descartarBloque(db, LIA, a, "reuniones", "mas-adelante")).ok, true);
  assert.ok(!sugeridos(await M.leerMapa(db, LIA, a)).some((s) => s.bloque.slug === "reuniones"));
  const luego = new Date(Date.now() + 31 * 86_400_000);
  const v = await M.leerMapa(db, LIA, a, luego);
  assert.ok(sugeridos(v).some((s) => s.bloque.slug === "reuniones"));
});

test("el líder de área cambia solo su torre y el integrante ve lo suyo", async () => {
  const { db, a } = await preparar();
  const vera = await M.leerMapa(db, VERA, a);
  assert.ok(sugeridos(vera).every((s) => s.area === "ventas"));
  assert.equal((await M.agregarBloque(db, VERA, a, "reuniones")).error, "sin-permiso");
  const raul = await M.leerMapa(db, RAUL, a);
  assert.deepEqual(raul.mapa.torres.map((t) => t.area), ["operaciones"]);
  assert.equal(sugeridos(raul).length, 0);
  assert.equal((await M.agregarBloque(db, RAUL, a, "reuniones")).error, "sin-permiso");
});

test("solicitar, ver el estado que pone quien administra y retirar", async () => {
  const { db, a } = await preparar();
  assert.equal((await M.solicitarBloque(db, RAUL, a, { que: " ", area: "base" })).error, "datos");
  assert.equal((await M.solicitarBloque(db, RAUL, a, { que: "IA en WhatsApp Business", area: "ventas", cada: "dia", tema: "whatsapp" })).ok, true);
  let v = await M.leerMapa(db, LIA, a);
  assert.equal(torre(v, "ventas").solicitudes.length, 1);
  assert.ok(!huecos(v).some((h) => h.tema === "whatsapp"));
  const id = torre(v, "ventas").solicitudes[0].id;
  assert.equal(await M.solicitudesParaAdmin(db, LIA), undefined);
  assert.equal((await M.cambiarSolicitud(db, LIA, id, "listo")).error, "sin-permiso");
  assert.equal((await M.solicitudesParaAdmin(db, ADMIN)).length, 1);
  assert.equal((await M.cambiarSolicitud(db, ADMIN, id, "construccion")).ok, true);
  v = await M.leerMapa(db, RAUL, a);
  assert.equal(columnas(v).flatMap((c) => c.solicitudes).length, 0, "Raúl es de Operaciones y no ve la torre de Ventas");
  v = await M.leerMapa(db, VERA, a);
  assert.equal(torre(v, "ventas").solicitudes[0].estado, "construccion");
  assert.equal(torre(v, "ventas").solicitudes[0].puedoRetirar, false);
  assert.equal((await M.retirarSolicitud(db, VERA, a, id)).error, "sin-permiso");
  assert.equal((await M.retirarSolicitud(db, RAUL, a, id)).ok, true);
  assert.equal((await M.solicitudesParaAdmin(db, ADMIN)).length, 0);
});

test("sin las tablas nuevas el mapa se lee y no se puede cambiar", async () => {
  const { db, a } = await preparar({ tablas: false });
  const v = await M.leerMapa(db, LIA, a);
  assert.equal(v.guarda, false);
  assert.ok(enMapa(v).length > 0);
});

test("el equipo de ejemplo arma su mapa y la cookie se limpia", () => {
  const v = demoMapa("lider", leerMapaDemo());
  assert.equal(sugeridos(v).length, 3);
  assert.ok(v.mapa.total >= 6);
  assert.deepEqual(leerMapaDemo("no es json"), { en: [], no: [], sol: [] });
  assert.deepEqual(leerMapaDemo(JSON.stringify({ en: [["x", "otra"]], sol: [{ id: 1 }] })), { en: [], no: [], sol: [] });
});

// Acceso a laboratorios y pasos de Premium por el plan de la empresa.
const activar = (db, a, hasta = "2099-01-01") => db`
  insert into equipo_empresas (equipo_id, creada_por, personas, pais, estado) values (${a}, ${LIA.email}, 3, 'Colombia', 'activa')`;

test("un equipo abre solo los caminos de su mapa", async () => {
  const { db, a } = await preparar();
  await activar(db, a);
  // El de su plan aprobado sí, uno que solo está sugerido no.
  assert.equal(await A.incluidoPorEquipo(db, VERA.email, "consulta-a-propuesta"), true);
  assert.equal(await A.incluidoPorEquipo(db, RAUL.email, "consulta-a-propuesta"), true, "la torre de otra área también es del mapa");
  assert.equal(await A.incluidoPorEquipo(db, VERA.email, "reuniones"), false);
  await M.agregarBloque(db, LIA, a, "reuniones");
  assert.equal(await A.incluidoPorEquipo(db, VERA.email, "reuniones"), true);
  await M.quitarBloque(db, LIA, a, "reuniones");
  assert.equal(await A.incluidoPorEquipo(db, VERA.email, "reuniones"), false);
  assert.equal(await A.incluidoPorEquipo(db, VERA.email.toUpperCase(), "consulta-a-propuesta"), true);
});

test("fuera del equipo no entra nadie, y quien sale deja de entrar", async () => {
  const { db, a } = await preparar();
  await activar(db, a);
  assert.equal(await A.incluidoPorEquipo(db, OTRA.email, "consulta-a-propuesta"), false);
  assert.equal(await A.incluidoPorEquipo(db, "nadie@x.co", "consulta-a-propuesta"), false);
  await db`update equipo_miembros set archivado_at = now() where email = ${VERA.email}`;
  assert.equal(await A.incluidoPorEquipo(db, VERA.email, "consulta-a-propuesta"), false);
  await db`update equipos set archivado_at = now() where id = ${a}`;
  assert.equal(await A.incluidoPorEquipo(db, LIA.email, "consulta-a-propuesta"), false);
});

test("una empresa en prueba o con el acceso vencido no abre nada", async () => {
  const { db, a } = await preparar();
  await db`insert into equipo_empresas (equipo_id, creada_por, personas, pais) values (${a}, ${LIA.email}, 3, 'Colombia')`;
  assert.equal(await A.incluidoPorEquipo(db, LIA.email, "consulta-a-propuesta"), false);
  assert.equal((await M.leerMapa(db, LIA, a)).incluye, false);
  await db`update equipo_empresas set estado = 'activa' where equipo_id = ${a}`;
  assert.equal(await A.incluidoPorEquipo(db, LIA.email, "consulta-a-propuesta"), true);
  assert.equal((await M.leerMapa(db, LIA, a)).incluye, true);
  await db`update equipos set acceso_hasta = '2020-01-01' where id = ${a}`;
  assert.equal(await A.incluidoPorEquipo(db, LIA.email, "consulta-a-propuesta"), false);
});

test("un equipo creado a mano abre los de su proyecto guiado, y un plan en borrador no abre nada", async () => {
  const { db, a } = await preparar({ plan: "borrador" });
  assert.equal(await A.incluidoPorEquipo(db, LIA.email, "consulta-a-propuesta"), false);
  assert.equal(await A.incluidoPorEquipo(db, LIA.email, "claude"), false);
  await db`insert into equipo_plantillas (slug, titulo, intro, tareas) values ('base-y-contexto-claude', 'Base', '', '[]'::jsonb)`;
  await db`insert into equipo_proyectos (equipo_id, plantilla_slug, titulo, tareas) values (${a}, 'base-y-contexto-claude', 'Base', '[]'::jsonb)`;
  assert.equal(await A.incluidoPorEquipo(db, LIA.email, "claude"), true);
});

test("sin las tablas nuevas el plan y los proyectos siguen abriendo", async () => {
  const { db, a } = await preparar({ tablas: false });
  assert.equal(await A.incluidoPorEquipo(db, LIA.email, "consulta-a-propuesta"), true);
});

test("lo que lee el mapa no alcanza para el menú: la página lee el equipo completo", async () => {
  const { db, a } = await preparar();
  // leerMapa no trae personas ni proyectos en `equipo`. Si la página se lo pasa al menú, se cae con cualquier equipo real.
  assert.equal((await M.leerMapa(db, LIA, a)).equipo.miembros, undefined);
  const e = await E.verEquipo(db, LIA, a);
  assert.ok(e.miembros.some((m) => m.id === e.miembroId));
  assert.ok(Array.isArray(e.proyectos));
  const pagina = readFileSync(new URL("../src/pages/equipo/[equipo]/mapa.astro", import.meta.url), "utf8");
  assert.doesNotMatch(pagina, /datos=\{datos\.equipo/);
  assert.match(pagina, /datos=\{equipoMenu\}/);
});
