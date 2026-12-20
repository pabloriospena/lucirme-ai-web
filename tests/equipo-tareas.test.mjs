// Cortes T1, T2 y T3 de Teams (19 dic 2026): tarea en una línea con persona y fecha, verla por lista, persona y semana,
// y el líder de área que crea y cambia tareas solo en su área.
// Contra un Postgres real en memoria (PGlite). Los textos y las personas son de mentira.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import * as E from "../src/lib/equipos.ts";
import * as X from "../src/lib/equipo-editar.ts";
import * as T from "../src/lib/equipo-tareas.ts";

const PABLO = { email: "admin@prueba.co" };
const LIA = { email: "lia@a.co" }, RAUL = { email: "raul@a.co" }, EVA = { email: "eva@a.co" }, OTRA = { email: "lider@b.co" };
const leer = (n) => readFileSync(new URL(`../db/${n}`, import.meta.url), "utf8");

const preparar = async () => {
  const pg = new PGlite();
  for (const n of ["012_equipos.sql", "016_equipo_sesiones.sql", "018_equipo_invitar.sql", "020_equipo_evidencias.sql", "027_equipo_contenido.sql"]) await pg.exec(leer(n));
  await pg.exec("create table usuarios (id uuid primary key default gen_random_uuid(), clerk_user_id text)");
  const db = async (partes, ...valores) => (await pg.query(partes.reduce((s, x, i) => s + "$" + i + x), valores)).rows;
  await db`insert into portal_admins values (${PABLO.email})`;
  const a = (await E.crearEquipo(db, PABLO, { nombre: "Equipo A", hasta: "2099-12-31", liderCorreo: LIA.email, liderNombre: "Lía" })).id;
  const b = (await E.crearEquipo(db, PABLO, { nombre: "Equipo B", hasta: "2099-12-31", liderCorreo: OTRA.email, liderNombre: "Otra" })).id;
  await E.agregarMiembro(db, LIA, a, { correo: RAUL.email, nombre: "Raúl", rol: "integrante" });
  await E.agregarMiembro(db, LIA, a, { correo: EVA.email, nombre: "Eva", rol: "integrante" });
  const id = async (equipo, p) => (await db`select id from equipo_miembros where equipo_id = ${equipo} and email = ${p.email}`)[0].id;
  const pa = (await X.crearProyectoPropio(db, PABLO, a, { titulo: "Tareas del mes" })).id;
  const pb = (await X.crearProyectoPropio(db, PABLO, b, { titulo: "Otro" })).id;
  return { db, a, b, pa, pb, raul: await id(a, RAUL), eva: await id(a, EVA), lia: await id(a, LIA), otra: await id(b, OTRA) };
};

test("entrega con botones: sin nada es solo marcar hecha, y cada botón pide su campo", () => {
  assert.deepEqual(T.leerEntrega(undefined), ["hecha"]);
  assert.deepEqual(T.leerEntrega(["hecha", "enlace", "otra"]), ["enlace"]);
  assert.deepEqual(T.leerEntrega("fecha"), ["fecha"]);
  assert.deepEqual(T.camposDeEntrega(["hecha"]), []);
  assert.deepEqual(T.camposDeEntrega(T.leerEntrega(["texto", "archivo"])).map((c) => [c.clave, c.tipo]), [["texto", "texto"], ["archivo", "enlace"]]);
});

test("fechas: semana de lunes a domingo, atajos y atrasada", () => {
  assert.equal(T.lunesDe("2026-12-19"), "2026-12-14"); // sábado
  assert.equal(T.lunesDe("2026-12-14"), "2026-12-14");
  assert.equal(T.lunesDe("2026-12-20"), "2026-12-14"); // domingo
  assert.equal(T.fechaPorDefecto("2026-12-16"), "2026-12-18"); // miércoles: este viernes
  assert.equal(T.fechaPorDefecto("2026-12-19"), "2026-12-25"); // sábado: el viernes que viene
  assert.deepEqual(T.atajosFecha("2026-12-16").map((x) => x.etiqueta), ["Hoy", "Mañana", "Viernes", "Próximo lunes"]);
  assert.deepEqual(T.atajosFecha("2026-12-19").map((x) => x.etiqueta), ["Hoy", "Mañana", "Próximo lunes", "Viernes"]); // en orden de fecha
  assert.equal(T.esFechaValida("2026-02-30"), false);
  assert.equal(T.atrasada({ vence: "2026-12-18", estado: "pendiente" }, "2026-12-19"), true);
  assert.equal(T.atrasada({ vence: "2026-12-18", estado: "en-revision" }, "2026-12-19"), false);
  assert.equal(T.atrasada({ vence: "2026-12-18", estado: "lista" }, "2026-12-19"), false);
  assert.equal(T.atrasada({ vence: "2026-12-19", estado: "pendiente" }, "2026-12-19"), false);
  assert.equal(T.atrasada({ estado: "pendiente" }, "2026-12-19"), false);
});

test("semana, mis tareas y el resumen del equipo salen de la fecha", () => {
  const hoy = "2026-12-17"; // jueves
  const t = (clave, vence, estado, quien, modo = "una", respuestas = []) => ({ clave, titulo: clave, modo, estado, vence, aCargo: quien ? [{ id: quien, nombre: quien }] : [], respuestas });
  const tareas = [
    t("ayer", "2026-12-16", "pendiente", "raul"),
    t("vieja", "2026-12-01", "en-curso", "eva"),
    t("hoy", "2026-12-17", "pendiente", "raul"),
    t("viernes", "2026-12-18", "pendiente", "eva"),
    t("hecha", "2026-12-16", "lista", "raul"),
    t("revision", "2026-12-15", "en-revision", "raul"),
    t("sindueno", "2026-12-18", "pendiente", undefined),
    t("sinfecha", undefined, "pendiente", "raul"),
    t("otra-semana", "2026-12-23", "pendiente", "raul"),
  ];
  const s = T.semana(tareas, T.lunesDe(hoy), hoy);
  assert.deepEqual(s.atrasadas.map((x) => x.clave), ["vieja", "ayer"]);
  assert.deepEqual(s.dias[2].tareas.map((x) => x.clave), ["hecha"]); // miércoles: "ayer" ya salió arriba como atrasada
  assert.deepEqual(s.dias[1].tareas.map((x) => x.clave), ["revision"]); // martes: entregada, en revisión, no atrasada
  assert.deepEqual(s.dias[4].tareas.map((x) => x.clave), ["viernes", "sindueno"]);
  assert.equal(s.dias[3].hoy, true);
  assert.equal(s.sinFecha, 1);
  // Otra semana no repite las atrasadas.
  assert.deepEqual(T.semana(tareas, "2026-12-21", hoy).atrasadas, []);

  const proyectos = [{ id: "p", titulo: "P", tareas }];
  assert.deepEqual(T.misTareasSemana(proyectos, "raul", hoy).map((x) => [x.clave, x.atrasada]), [["ayer", true], ["hoy", false]]);
  assert.deepEqual(T.misTareasSemana(proyectos, "eva", hoy).map((x) => x.clave), ["vieja", "viernes"]);
  const r = T.resumenEquipo(proyectos, hoy);
  assert.deepEqual(r.atrasadas.map((x) => x.clave), ["vieja", "ayer"]);
  assert.deepEqual(r.porRevisar.map((x) => x.clave), ["revision"]);
  assert.deepEqual(r.sinDueno.map((x) => x.clave), ["sindueno"]);

  const pp = T.porPersona(tareas, [{ id: "raul", nombre: "Raúl", rol: "integrante" }, { id: "eva", nombre: "Eva", rol: "integrante" }]);
  assert.deepEqual(pp.personas[1].tareas.map((x) => x.clave), ["vieja", "viernes"]);
  assert.deepEqual(pp.sinDueno.map((x) => x.clave), ["sindueno"]);
});

test("crean tareas quien administra y el Administrador del equipo; nadie más", async () => {
  const { db, a, b, pa, pb, raul, eva, otra } = await preparar();
  const d = { titulo: "Probar el prompt de cartera", persona: raul, vence: "2026-12-18" };
  assert.deepEqual(await X.crearTareaRapida(db, RAUL, a, pa, d), { ok: false, error: "sin-permiso" });
  assert.deepEqual(await X.crearTareaRapida(db, OTRA, a, pa, d), { ok: false, error: "no-encontrado" });
  // Un proyecto de otro equipo no existe desde este.
  assert.deepEqual(await X.crearTareaRapida(db, LIA, a, pb, d), { ok: false, error: "no-encontrado" });
  // Una persona de otro equipo no se puede asignar.
  assert.deepEqual(await X.crearTareaRapida(db, LIA, a, pa, { ...d, persona: otra }), { ok: false, error: "datos" });
  // Título, persona y fecha son obligatorios.
  for (const falta of [{ titulo: "" }, { persona: "" }, { vence: "" }, { vence: "2026-02-30" }]) {
    assert.deepEqual(await X.crearTareaRapida(db, LIA, a, pa, { ...d, ...falta }), { ok: false, error: "datos" });
  }

  const r = await X.crearTareaRapida(db, LIA, a, pa, d);
  assert.deepEqual(r, { ok: true, clave: "probar-el-prompt-de-cartera", yaTenia: 0 });
  // Pablo la crea desde el panel; el aviso suave cuenta la otra de Raúl en esa semana.
  const r2 = await X.crearTareaRapida(db, PABLO, a, pa, { titulo: "Medir el tiempo", persona: raul, vence: "2026-12-16", entrega: ["enlace"], revision: "on", instrucciones: "Anota cuánto tardas." });
  assert.equal(r2.yaTenia, 1);
  assert.equal((await X.crearTareaRapida(db, LIA, a, pa, { ...d, persona: eva, vence: "2026-12-21" })).yaTenia, 0);

  // El equipo B no ve nada del A.
  assert.equal(await E.verProyecto(db, OTRA, a, pa), undefined);
  assert.equal((await E.verProyecto(db, OTRA, b, pb)).tareas.length, 0);

  // Raúl ve la tarea como suya, con fecha y sin el correo de quien la creó. Eva no la tiene a cargo.
  const v = await E.verProyecto(db, RAUL, a, pa);
  const t = v.tareas.find((x) => x.clave === "probar-el-prompt-de-cartera");
  assert.equal(t.vence, "2026-12-18");
  assert.deepEqual(t.aCargo.map((m) => m.nombre), ["Raúl"]);
  assert.equal(t.creadaPor, undefined);
  assert.deepEqual(t.campos, []);
  assert.equal(t.puedoEntregar, true);
  // Las tareas con fecha no esperan turno: lo siguiente de Raúl es la de fecha más cercana.
  assert.equal(v.siguiente, "medir-el-tiempo");
  assert.equal((await E.verProyecto(db, EVA, a, pa)).tareas.find((x) => x.clave === "probar-el-prompt-de-cartera").puedoEntregar, false);

  // Solo marcar hecha: se entrega sin campos. Un enlace pide una dirección.
  assert.equal((await E.entregar(db, RAUL, a, pa, "probar-el-prompt-de-cartera", {})).estado, "lista");
  assert.deepEqual(await E.entregar(db, EVA, a, pa, "medir-el-tiempo", { enlace: "https://x.co" }), { ok: false, error: "sin-permiso" });
  assert.deepEqual(await E.entregar(db, RAUL, a, pa, "medir-el-tiempo", { enlace: "no es un enlace" }), { ok: false, error: "datos" });
  assert.equal((await E.entregar(db, RAUL, a, pa, "medir-el-tiempo", { enlace: "https://docs.ejemplo.co/x" })).estado, "en-revision");

  // El correo de quien la creó queda guardado, pero el equipo no lo ve.
  const guardada = (await X.equipoParaEditar(db, PABLO, a)).proyectos[0].tareas;
  assert.equal(guardada[0].creadaPor, LIA.email);
  assert.equal(guardada[1].asignada, raul);
  assert.deepEqual(guardada[1].entrega, ["enlace"]);
});

test("acceso vencido: el Administrador ya no crea tareas", async () => {
  const { db, a, pa, raul } = await preparar();
  await E.fijarAcceso(db, PABLO, a, "2020-01-01");
  assert.deepEqual(await X.crearTareaRapida(db, LIA, a, pa, { titulo: "x", persona: raul, vence: "2026-12-18" }), { ok: false, error: "vencido" });
});

test("cambiar persona y fecha, y el formulario completo conserva lo de T1", async () => {
  const { db, a, pa, raul, eva } = await preparar();
  const { clave } = await X.crearTareaRapida(db, LIA, a, pa, { titulo: "Revisar casos", persona: raul, vence: "2026-12-18", entrega: ["texto"] });
  assert.deepEqual(await X.cambiarPersonaYFecha(db, RAUL, a, pa, clave, { persona: eva }), { ok: false, error: "sin-permiso" });
  assert.deepEqual(await X.cambiarPersonaYFecha(db, LIA, a, pa, clave, { vence: "mañana" }), { ok: false, error: "datos" });
  assert.ok((await X.cambiarPersonaYFecha(db, LIA, a, pa, clave, { persona: eva, vence: "2026-12-22" })).ok);
  let t = (await E.verProyecto(db, LIA, a, pa)).tareas[0];
  assert.deepEqual([t.vence, t.aCargo.map((m) => m.nombre)], ["2026-12-22", ["Eva"]]);

  // Pablo edita el texto en el panel sin instrucciones: la tarea tiene fecha, y no pierde la fecha ni la entrega.
  assert.ok((await X.guardarTarea(db, PABLO, a, pa, { clave, titulo: "Revisar casos abiertos", rol: "integrante", instrucciones: "", campos: "Tu respuesta" })).ok);
  const g = (await X.equipoParaEditar(db, PABLO, a)).proyectos[0].tareas[0];
  assert.deepEqual([g.titulo, g.vence, g.entrega, g.origen, g.creadaPor], ["Revisar casos abiertos", "2026-12-22", ["texto"], "manual", LIA.email]);
  // Quitar la fecha y la persona: deja de salir en Semana y vuelve a ser del rol.
  assert.ok((await X.cambiarPersonaYFecha(db, PABLO, a, pa, clave, { persona: "", vence: "" })).ok);
  t = (await E.verProyecto(db, LIA, a, pa)).tareas[0];
  assert.equal(t.vence, undefined);
  assert.deepEqual(t.aCargo.map((m) => m.nombre).sort(), ["Eva", "Raúl"]);

  // El formulario completo del panel también pone persona y fecha a una tarea nueva, y no acepta una persona ajena.
  assert.ok((await X.guardarTarea(db, PABLO, a, pa, { titulo: "Cerrar el mes", rol: "integrante", instrucciones: "Cuadrar.", campos: "", vence: "2026-12-30", persona: raul })).ok);
  const nueva = (await E.verProyecto(db, LIA, a, pa)).tareas.find((x) => x.clave === "cerrar-el-mes");
  assert.deepEqual([nueva.vence, nueva.aCargo.map((m) => m.nombre)], ["2026-12-30", ["Raúl"]]);
  const { otra } = await preparar().then(async (z) => ({ otra: z.otra }));
  assert.deepEqual(await X.guardarTarea(db, PABLO, a, pa, { titulo: "x", rol: "integrante", instrucciones: "y", persona: otra }), { ok: false, error: "datos" });
});

test("T3: el líder de área crea y cambia tareas solo en su área", async () => {
  const { db, a, b, pa, pb, raul, eva, lia, otra } = await preparar();
  const MIA = { email: "mia@a.co" }, SOL = { email: "sol@a.co" };
  await E.agregarMiembro(db, LIA, a, { correo: MIA.email, nombre: "Mía", rol: "integrante" });
  await E.agregarMiembro(db, LIA, a, { correo: SOL.email, nombre: "Sol", rol: "integrante" });
  // Mía es líder de Ventas. Raúl es de Ventas; Eva de Marketing. Sol es líder de área sin área.
  await db`update equipo_miembros set rol = 'lider-area', area = 'ventas' where email = ${MIA.email}`;
  await db`update equipo_miembros set rol = 'lider-area' where email = ${SOL.email}`;
  await db`update equipo_miembros set area = 'ventas' where id = ${raul}`;
  await db`update equipo_miembros set area = 'marketing' where id = ${eva}`;
  const mia = (await db`select id from equipo_miembros where email = ${MIA.email}`)[0].id;
  const d = { titulo: "Llamar a tres clientes", persona: raul, vence: "2026-12-22" };

  // Crea para alguien de su área y para sí misma. La tarea guarda el área de la persona.
  const r = await X.crearTareaRapida(db, MIA, a, pa, d);
  assert.equal(r.ok, true);
  assert.equal((await X.crearTareaRapida(db, MIA, a, pa, { ...d, titulo: "Preparar el guion", persona: mia })).ok, true);
  let guardadas = (await X.equipoParaEditar(db, PABLO, a)).proyectos[0].tareas;
  assert.deepEqual(guardadas.map((t) => [t.titulo, t.area, t.creadaPor]), [["Llamar a tres clientes", "ventas", MIA.email], ["Preparar el guion", "ventas", MIA.email]]);

  // No crea para otra área, ni para el Administrador sin área, ni en otro equipo.
  assert.deepEqual(await X.crearTareaRapida(db, MIA, a, pa, { ...d, persona: eva }), { ok: false, error: "sin-permiso" });
  assert.deepEqual(await X.crearTareaRapida(db, MIA, a, pa, { ...d, persona: lia }), { ok: false, error: "sin-permiso" });
  assert.deepEqual(await X.crearTareaRapida(db, MIA, b, pb, { ...d, persona: otra }), { ok: false, error: "no-encontrado" });
  // Un líder de área sin área todavía no crea tareas.
  assert.deepEqual(await X.crearTareaRapida(db, SOL, a, pa, d), { ok: false, error: "sin-permiso" });

  // El Administrador crea una para Eva (Marketing): Mía no la puede cambiar ni pasar a su área.
  const { clave: deEva } = await X.crearTareaRapida(db, LIA, a, pa, { titulo: "Revisar la campaña", persona: eva, vence: "2026-12-23" });
  assert.deepEqual(await X.cambiarPersonaYFecha(db, MIA, a, pa, deEva, { vence: "2026-12-30" }), { ok: false, error: "sin-permiso" });
  assert.deepEqual(await X.cambiarPersonaYFecha(db, MIA, a, pa, deEva, { persona: raul }), { ok: false, error: "sin-permiso" });
  // Una que el Administrador le asignó a Raúl (Ventas) sí la puede cambiar, pero no pasársela a Eva ni dejarla sin persona.
  const { clave: deRaul } = await X.crearTareaRapida(db, LIA, a, pa, { titulo: "Actualizar el CRM", persona: raul, vence: "2026-12-23" });
  assert.ok((await X.cambiarPersonaYFecha(db, MIA, a, pa, deRaul, { persona: mia, vence: "2026-12-24" })).ok);
  assert.deepEqual(await X.cambiarPersonaYFecha(db, MIA, a, pa, deRaul, { persona: eva }), { ok: false, error: "sin-permiso" });
  assert.deepEqual(await X.cambiarPersonaYFecha(db, MIA, a, pa, deRaul, { persona: "" }), { ok: false, error: "sin-permiso" });
  // Una que ella creó la sigue pudiendo cambiar aunque la persona cambie de área.
  await db`update equipo_miembros set area = 'finanzas' where id = ${raul}`;
  assert.ok((await X.cambiarPersonaYFecha(db, MIA, a, pa, r.clave, { vence: "2026-12-29" })).ok);
  await db`update equipo_miembros set area = 'ventas' where id = ${raul}`;

  // El Administrador sigue pudiendo todo, y al pasar la tarea de Eva a Raúl cambia su área.
  assert.ok((await X.cambiarPersonaYFecha(db, LIA, a, pa, deEva, { persona: raul })).ok);
  guardadas = (await X.equipoParaEditar(db, PABLO, a)).proyectos[0].tareas;
  assert.equal(guardadas.find((t) => t.clave === deEva).area, "ventas");
  assert.ok((await X.cambiarPersonaYFecha(db, PABLO, a, pa, deEva, { persona: "" })).ok);
  assert.equal((await X.equipoParaEditar(db, PABLO, a)).proyectos[0].tareas.find((t) => t.clave === deEva).area, undefined);

  // Lo que ve Mía: su área y las áreas del equipo; el Administrador no recibe áreas.
  const vm = await E.verEquipo(db, MIA, a);
  assert.equal(vm.area, "ventas");
  assert.equal(vm.areas[eva], "marketing");
  assert.deepEqual((await E.verEquipo(db, LIA, a)).areas, {});
  const pm = await E.verProyecto(db, MIA, a, pa);
  const enVentas = pm.tareas.filter((t) => T.tareaEnArea(t, "ventas", vm.areas)).map((t) => t.titulo);
  // La de Eva quedó sin persona, del rol Integrante: también le toca a Raúl, así que sale en Ventas.
  assert.deepEqual(enVentas, ["Llamar a tres clientes", "Preparar el guion", "Revisar la campaña", "Actualizar el CRM"]);
  assert.equal(pm.tareas.find((t) => t.clave === r.clave).creadaPorMi, true);
  assert.equal(pm.tareas.find((t) => t.clave === deRaul).creadaPorMi, false);
  // Nada del equipo A se ve desde el B.
  assert.equal(await E.verProyecto(db, OTRA, a, pa), undefined);
});

test("T3: reglas de alcance sin base", () => {
  const todo = { todo: true };
  const ventas = { todo: false, area: "ventas", email: "mia@a.co", miembroId: "m" };
  assert.equal(T.puedeAsignarA(todo, { id: "x", area: null }), true);
  assert.equal(T.puedeAsignarA(ventas, { id: "m", area: null }), true);
  assert.equal(T.puedeAsignarA(ventas, { id: "x", area: "ventas" }), true);
  assert.equal(T.puedeAsignarA(ventas, { id: "x", area: "marketing" }), false);
  assert.equal(T.puedeAsignarA(ventas, { id: "x", area: null }), false);
  assert.equal(T.puedeEditarTarea(ventas, { creadaPor: "mia@a.co" }, { id: "x", area: "marketing" }), true);
  assert.equal(T.puedeEditarTarea(ventas, {}, { id: "x", area: "ventas" }), true);
  assert.equal(T.puedeEditarTarea(ventas, {}, undefined), false);
  assert.equal(T.puedeEditarTarea(ventas, { creadaPor: "otro@a.co" }, { id: "x", area: "finanzas" }), false);
  assert.equal(T.tareaEnArea({ aCargo: [] , area: "ventas" }, "ventas", {}), true);
  assert.equal(T.tareaEnArea({ aCargo: [{ id: "x" }] }, "ventas", { x: "ventas" }), true);
  assert.equal(T.tareaEnArea({ aCargo: [{ id: "x" }] }, "ventas", { x: "marketing" }), false);
});
