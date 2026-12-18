// Edición de equipos desde el panel (18 dic 2026): proyectos propios, tareas, y guías con texto completo.
// Contra un Postgres real en memoria (PGlite). Los textos son de mentira.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import * as E from "../src/lib/equipos.ts";
import * as X from "../src/lib/equipo-editar.ts";
import { bloquesGuia } from "../src/lib/texto-guia.ts";

const PABLO = { email: "admin@prueba.co" };
const LIA = { email: "lia@a.co" }, RAUL = { email: "raul@a.co" }, OTRA = { email: "lider@b.co" };
const leer = (n) => readFileSync(new URL(`../db/${n}`, import.meta.url), "utf8");

const preparar = async () => {
  const pg = new PGlite();
  for (const n of ["012_equipos.sql", "016_equipo_sesiones.sql", "027_equipo_contenido.sql", "027_equipo_contenido.sql"]) await pg.exec(leer(n));
  await pg.exec("create table usuarios (id uuid primary key default gen_random_uuid(), clerk_user_id text)");
  const db = async (partes, ...valores) => (await pg.query(partes.reduce((s, x, i) => s + "$" + i + x), valores)).rows;
  await db`insert into portal_admins values (${PABLO.email})`;
  await db`insert into equipo_plantillas (slug, titulo, tareas, publicada) values ('base', 'Base', '[]'::jsonb, true)`;
  const a = (await E.crearEquipo(db, PABLO, { nombre: "Equipo A", hasta: "2099-12-31", liderCorreo: LIA.email, liderNombre: "Lía" })).id;
  const b = (await E.crearEquipo(db, PABLO, { nombre: "Equipo B", hasta: "2099-12-31", liderCorreo: OTRA.email, liderNombre: "Otra" })).id;
  await E.agregarMiembro(db, LIA, a, { correo: RAUL.email, nombre: "Raúl", rol: "integrante" });
  return { db, a, b };
};

const TAREA = { titulo: "Depurar la cartera", rol: "responsable", revision: "on", instrucciones: "Primero los vencidos.\nLuego el resto.", listoCuando: "Todo revisado", campos: "Qué se corrigió\nfecha: Fecha de corte" };

test("un proyecto propio con tareas: solo quien administra, el equipo lo ve y trabaja", async () => {
  const { db, a, b } = await preparar();
  assert.deepEqual(await X.crearProyectoPropio(db, LIA, a, { titulo: "x" }), { ok: false, error: "sin-permiso" });
  assert.deepEqual(await X.crearProyectoPropio(db, PABLO, a, { titulo: "" }), { ok: false, error: "datos" });
  const p = (await X.crearProyectoPropio(db, PABLO, a, { titulo: "Seguimiento", intro: "Lo de la sesión" })).id;

  // La plantilla propia no se ofrece a nadie.
  assert.deepEqual((await E.plantillasPublicadas(db, PABLO)).map((x) => x.slug), ["base"]);

  assert.ok((await X.guardarTarea(db, PABLO, a, p, TAREA)).ok);
  assert.ok((await X.guardarTarea(db, PABLO, a, p, { ...TAREA, titulo: "Revisar casos", rol: "integrante", revision: undefined, campos: "" })).ok);
  assert.ok((await X.guardarTarea(db, PABLO, a, p, { ...TAREA, titulo: "Depurar la cartera", rol: "lider" })).ok); // mismo título, otra clave
  assert.deepEqual(await X.guardarTarea(db, LIA, a, p, TAREA), { ok: false, error: "sin-permiso" });
  assert.deepEqual(await X.guardarTarea(db, PABLO, a, p, { ...TAREA, rol: "jefe" }), { ok: false, error: "datos" });
  assert.deepEqual(await X.guardarTarea(db, PABLO, a, p, { ...TAREA, instrucciones: "" }), { ok: false, error: "datos" });
  // Desde otro equipo el proyecto no existe.
  assert.deepEqual(await X.guardarTarea(db, PABLO, b, p, TAREA), { ok: false, error: "no-encontrado" });

  const v = await X.equipoParaEditar(db, PABLO, a);
  const tareas = v.proyectos[0].tareas;
  assert.equal(v.proyectos[0].propio, true);
  assert.deepEqual(tareas.map((t) => t.clave), ["depurar-la-cartera", "revisar-casos", "depurar-la-cartera-2"]);
  assert.deepEqual(tareas[0].campos, [{ clave: "que-se-corrigio", etiqueta: "Qué se corrigió", tipo: "texto" }, { clave: "fecha-de-corte", etiqueta: "Fecha de corte", tipo: "fecha" }]);
  assert.equal(tareas[1].revision, false);
  assert.equal(await X.equipoParaEditar(db, LIA, a), undefined);

  // El equipo lo ve como cualquier proyecto y la integrante entrega la suya.
  const proyecto = await E.verProyecto(db, RAUL, a, p);
  assert.equal(proyecto.progreso.total, 3);
  assert.equal((await E.entregar(db, RAUL, a, p, "revisar-casos", {})).estado, "lista");

  // Mover cambia el orden; los extremos no se mueven.
  assert.ok((await X.moverTarea(db, PABLO, a, p, "depurar-la-cartera-2", "arriba")).ok);
  assert.deepEqual(await X.moverTarea(db, PABLO, a, p, "depurar-la-cartera", "arriba"), { ok: false, error: "datos" });
  assert.deepEqual((await X.equipoParaEditar(db, PABLO, a)).proyectos[0].tareas.map((t) => t.clave), ["depurar-la-cartera", "depurar-la-cartera-2", "revisar-casos"]);

  // Con respuestas no se quita ni cambia su modo o campos; el texto sí.
  assert.deepEqual(await X.quitarTarea(db, PABLO, a, p, "revisar-casos"), { ok: false, error: "datos" });
  assert.ok((await X.guardarTarea(db, PABLO, a, p, { ...TAREA, clave: "revisar-casos", titulo: "Revisar casos críticos", rol: "integrante", modo: "cada-uno", campos: "Nuevo" })).ok);
  const fija = (await X.equipoParaEditar(db, PABLO, a)).proyectos[0].tareas.find((t) => t.clave === "revisar-casos");
  assert.equal(fija.titulo, "Revisar casos críticos");
  assert.equal(fija.modo, "una");
  assert.deepEqual(fija.campos, []);
  assert.equal(fija.respuestas, 1);
  // Sin respuestas sí se quita. Una clave que no existe no crea nada.
  assert.ok((await X.quitarTarea(db, PABLO, a, p, "depurar-la-cartera-2")).ok);
  assert.deepEqual(await X.guardarTarea(db, PABLO, a, p, { ...TAREA, clave: "no-existe" }), { ok: false, error: "datos" });
  assert.equal((await X.equipoParaEditar(db, PABLO, a)).proyectos[0].tareas.length, 2);

  // Nombre del proyecto y del equipo.
  assert.ok((await X.editarProyecto(db, PABLO, a, p, { titulo: "Seguimiento de diciembre", intro: "" })).ok);
  assert.ok((await X.renombrarEquipo(db, PABLO, a, "Equipo A2")).ok);
  assert.deepEqual(await X.renombrarEquipo(db, LIA, a, "x"), { ok: false, error: "sin-permiso" });
  const otra = await X.equipoParaEditar(db, PABLO, a);
  assert.equal(otra.nombre, "Equipo A2");
  assert.equal(otra.proyectos[0].titulo, "Seguimiento de diciembre");
});

test("una guía lleva texto completo, resumen hasta 1200, y el texto se conserva si no llega", async () => {
  const { db, a, b } = await preparar();
  const largo = "x".repeat(5000);
  const id = (await E.guardarSesion(db, PABLO, a, { tipo: "guia", titulo: "Guía", resumen: "r".repeat(1500), contenido: largo })).id;
  let g = await E.verGuia(db, RAUL, a, id);
  assert.equal(g.resumen.length, 1200);
  assert.equal(g.contenido.length, 5000);
  // Un formulario sin el campo no borra el texto.
  assert.ok((await E.guardarSesion(db, PABLO, a, { id, tipo: "guia", titulo: "Guía 2" })).ok);
  g = await E.verGuia(db, RAUL, a, id);
  assert.equal(g.titulo, "Guía 2");
  assert.equal(g.contenido.length, 5000);
  // Otro equipo no la ve.
  assert.equal(await E.verGuia(db, OTRA, a, id), undefined);
  assert.equal(await E.verGuia(db, OTRA, b, id), undefined);
});

test("el texto de una guía se lee en bloques sin HTML", () => {
  const b = bloquesGuia("**Para qué.** Hola <script>\n\n## Reglas\n1. Uno\n2. **Dos**\n- a\n\n```\nprompt [X]\n```\n| Campo | Dato |\n|---|---|\n| Placa | ABC |\nfin **abierto");
  assert.deepEqual(b.map((x) => x.tipo), ["parrafo", "titulo", "lista", "lista", "codigo", "tabla", "parrafo"]);
  assert.deepEqual(b[0].partes, [{ texto: "Para qué.", negrilla: true }, { texto: " Hola <script>", negrilla: false }]);
  assert.equal(b[2].ordenada, true);
  assert.deepEqual(b[2].items[1], [{ texto: "Dos", negrilla: true }]);
  assert.equal(b[4].texto, "prompt [X]");
  assert.deepEqual(b[5].filas, [[[{ texto: "Placa", negrilla: false }], [{ texto: "ABC", negrilla: false }]]]);
  assert.deepEqual(b[6].partes, [{ texto: "fin **abierto", negrilla: false }]);
});
