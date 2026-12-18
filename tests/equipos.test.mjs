// Pruebas del producto para equipos contra un Postgres real que corre en memoria (PGlite).
// Los textos de la plantilla son de mentira: los reales viven en la base.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import * as E from "../src/lib/equipos.ts";
import { borrarDatosDeCuenta } from "../src/lib/cuenta-datos.ts";

const t = (clave, rol, modo, extra = {}) => ({
  clave, titulo: clave, rol, modo, revision: false, instrucciones: "x", listoCuando: "x", campos: [], ...extra,
});
const campo = (clave, tipo = "texto") => ({ clave, etiqueta: clave, tipo });
const TAREAS = [
  t("elegir", "lider", "una", { campos: [campo("trabajo"), campo("resultado")] }),
  t("compartir", "responsable", "cada-uno", { quienes: "todos" }),
  t("contexto", "integrante", "una", { revision: true, campos: [campo("nota")] }),
  t("instrucciones", "responsable", "una"),
  t("probar", "integrante", "cada-uno", { quienes: "integrantes", campos: [campo("prueba")] }),
  t("aprobar", "lider", "una", { campos: [campo("duenio"), campo("revision", "fecha")] }),
];

const PABLO = { email: "admin@prueba.co" };
const [LIA, RAUL, INES] = ["lia@a.co", "raul@a.co", "ines@a.co"].map((email) => ({ email }));
const OTRA = { email: "lider@b.co" };
const NADIE = { email: "nadie@c.co" };

const preparar = async () => {
  const pg = new PGlite();
  const migracion = readFileSync(new URL("../db/012_equipos.sql", import.meta.url), "utf8");
  await pg.exec(migracion);
  await pg.exec(migracion); // se puede correr dos veces
  await pg.exec("create table usuarios (id uuid primary key default gen_random_uuid(), clerk_user_id text)");
  const db = async (partes, ...valores) =>
    (await pg.query(partes.reduce((s, x, i) => s + "$" + i + x), valores)).rows;
  await db`insert into portal_admins values (${PABLO.email})`;
  await db`insert into equipo_plantillas (slug, titulo, tareas, publicada) values ('base', 'Base', ${JSON.stringify(TAREAS)}::jsonb, true)`;

  const crear = async (nombre, lider) =>
    (await E.crearEquipo(db, PABLO, { nombre, hasta: "2099-12-31", liderCorreo: lider.email, liderNombre: nombre })).id;
  const a = await crear("Equipo A", LIA);
  const b = await crear("Equipo B", OTRA);
  await E.agregarMiembro(db, LIA, a, { correo: RAUL.email, nombre: "Raúl", rol: "responsable" });
  await E.agregarMiembro(db, LIA, a, { correo: INES.email.toUpperCase(), nombre: "Inés", rol: "integrante" });
  const pa = (await E.iniciarProyecto(db, LIA, a, "base")).id;
  const pb = (await E.iniciarProyecto(db, OTRA, b, "base")).id;
  const id = async (equipo, p) => (await E.accesoEquipo(db, p, equipo)).miembroId;
  return { pg, db, a, b, pa, pb, id };
};

const DATOS = { trabajo: "Cotizaciones", resultado: "Enviada el mismo día" };

test("un equipo completa las seis tareas con tres personas", async () => {
  const { db, a, pa } = await preparar();
  const ver = (p) => E.verProyecto(db, p, a, pa);
  assert.equal((await ver(LIA)).siguiente, "elegir");
  assert.equal((await E.entregar(db, LIA, a, pa, "elegir", DATOS)).estado, "lista");
  for (const p of [LIA, RAUL]) await E.entregar(db, p, a, pa, "compartir", {});
  assert.equal((await ver(LIA)).tareas[1].estado, "en-curso");
  await E.entregar(db, INES, a, pa, "compartir", {});
  assert.equal((await ver(LIA)).tareas[1].estado, "lista");

  assert.equal((await E.entregar(db, INES, a, pa, "contexto", { nota: "v1" })).estado, "en-revision");
  assert.equal((await ver(LIA)).siguiente, "contexto");
  assert.deepEqual(await E.revisar(db, LIA, a, pa, "contexto", "devolver", ""), { ok: false, error: "datos" });
  assert.ok((await E.revisar(db, LIA, a, pa, "contexto", "devolver", "Falta el cliente")).ok);
  assert.equal((await ver(INES)).siguiente, "contexto");
  await E.entregar(db, INES, a, pa, "contexto", { nota: "v2" });
  assert.ok((await E.revisar(db, LIA, a, pa, "contexto", "aprobar", "")).ok);

  await E.entregar(db, RAUL, a, pa, "instrucciones", {});
  await E.entregar(db, INES, a, pa, "probar", { prueba: "Salió bien" });
  assert.deepEqual(await E.entregar(db, LIA, a, pa, "aprobar", { duenio: "Raúl", revision: "2027-02-30" }), { ok: false, error: "datos" });
  await E.entregar(db, LIA, a, pa, "aprobar", { duenio: "Raúl", revision: "2027-03-01" });
  assert.deepEqual((await ver(LIA)).progreso, { listas: 6, total: 6 });
  const eventos = await db`select tipo, count(*)::int as n from equipo_eventos group by tipo order by tipo`;
  assert.deepEqual(eventos.map((e) => [e.tipo, e.n]), [["aprobada", 1], ["devuelta", 1], ["entregada", 9]]);
});

test("otra empresa y un desconocido no leen ni escriben nada", async () => {
  const { db, a, b, pa, pb, id } = await preparar();
  await E.entregar(db, LIA, a, pa, "elegir", DATOS);
  const lia = await id(a, LIA);
  const noEsta = { ok: false, error: "no-encontrado" };
  for (const intruso of [OTRA, NADIE]) {
    assert.equal(await E.verEquipo(db, intruso, a), undefined);
    assert.equal(await E.verProyecto(db, intruso, a, pa), undefined);
    assert.deepEqual(await E.entregar(db, intruso, a, pa, "elegir", DATOS), noEsta);
    assert.deepEqual(await E.revisar(db, intruso, a, pa, "contexto", "aprobar", ""), noEsta);
    assert.deepEqual(await E.asignar(db, intruso, a, pa, "contexto", null), noEsta);
    assert.deepEqual(await E.agregarMiembro(db, intruso, a, { correo: intruso.email, nombre: "x", rol: "lider" }), noEsta);
    assert.deepEqual(await E.cambiarRol(db, intruso, a, lia, "integrante"), noEsta);
    assert.deepEqual(await E.archivarMiembro(db, intruso, a, lia), noEsta);
    assert.deepEqual(await E.iniciarProyecto(db, intruso, a, "base"), noEsta);
  }
  // Usar el equipo propio con ids del otro tampoco sirve.
  assert.equal(await E.verProyecto(db, OTRA, b, pa), undefined);
  assert.deepEqual(await E.entregar(db, OTRA, b, pa, "elegir", DATOS), noEsta);
  assert.deepEqual(await E.cambiarRol(db, OTRA, b, lia, "integrante"), { ok: false, error: "datos" });
  assert.deepEqual(await E.archivarMiembro(db, OTRA, b, lia), { ok: false, error: "datos" });
  assert.deepEqual(await E.asignar(db, OTRA, b, pb, "contexto", lia), { ok: false, error: "datos" });
  assert.equal((await E.verProyecto(db, OTRA, b, pb)).tareas[0].respuestas.length, 0);
  assert.deepEqual((await E.equiposDe(db, OTRA)).map((e) => e.id), [b]);
});

test("la base misma impide mezclar datos de dos equipos", async () => {
  const { db, a, b, pa, id } = await preparar();
  const deB = await id(b, OTRA);
  await assert.rejects(db`insert into equipo_respuestas (equipo_id, proyecto_id, tarea_clave, miembro_id, compartida, estado)
    values (${a}, ${pa}, 'elegir', ${deB}, true, 'lista')`);
  await assert.rejects(db`insert into equipo_respuestas (equipo_id, proyecto_id, tarea_clave, miembro_id, compartida, estado)
    values (${b}, ${pa}, 'elegir', ${deB}, true, 'lista')`);
});

test("cada rol hace lo suyo y quien administra no ve respuestas", async () => {
  const { db, a, pa, id } = await preparar();
  const sinPermiso = { ok: false, error: "sin-permiso" };
  assert.deepEqual(await E.entregar(db, INES, a, pa, "elegir", DATOS), sinPermiso);
  assert.deepEqual(await E.agregarMiembro(db, INES, a, { correo: "x@a.co", nombre: "x", rol: "lider" }), sinPermiso);
  assert.deepEqual(await E.crearEquipo(db, LIA, { nombre: "x", hasta: "2099-01-01", liderCorreo: "x@x.co", liderNombre: "x" }), sinPermiso);
  assert.equal(await E.avanceDeEquipos(db, LIA), undefined);

  // Cada quien ve solo su prueba; el líder las ve todas.
  await E.entregar(db, INES, a, pa, "probar", { prueba: "secreto de Inés" });
  assert.equal((await E.verProyecto(db, RAUL, a, pa)).tareas[4].respuestas.length, 0);
  assert.equal((await E.verProyecto(db, LIA, a, pa)).tareas[4].respuestas.length, 1);
  assert.ok((await E.verEquipo(db, RAUL, a)).miembros.every((m) => m.correo === undefined));

  assert.equal(await E.verProyecto(db, PABLO, a, pa), undefined);
  const panel = await E.avanceDeEquipos(db, PABLO);
  assert.ok(!JSON.stringify(panel).includes("secreto"));
  assert.deepEqual(panel[0].proyectos[0], { slug: "base", titulo: "Base", listas: 1, total: 6 });

  // El líder puede asignar una tarea compartida; entonces es solo de esa persona.
  assert.ok((await E.asignar(db, LIA, a, pa, "contexto", await id(a, RAUL))).ok);
  assert.deepEqual(await E.entregar(db, INES, a, pa, "contexto", { nota: "x" }), sinPermiso);
  assert.ok((await E.entregar(db, RAUL, a, pa, "contexto", { nota: "x" })).ok);

  // El equipo no se queda sin líder.
  const lia = await id(a, LIA);
  assert.deepEqual(await E.archivarMiembro(db, LIA, a, lia), { ok: false, error: "datos" });
  assert.deepEqual(await E.cambiarRol(db, LIA, a, lia, "integrante"), { ok: false, error: "datos" });
  // Agregar a quien ya está no le cambia el rol.
  assert.deepEqual(await E.agregarMiembro(db, LIA, a, { correo: LIA.email, nombre: "x", rol: "integrante" }), { ok: false, error: "datos" });
});

test("con el acceso vencido se lee y no se escribe; quien sale ya no entra", async () => {
  const { db, a, pa, id } = await preparar();
  await E.entregar(db, LIA, a, pa, "elegir", DATOS);
  assert.ok((await E.fijarAcceso(db, PABLO, a, "2020-01-01")).ok);
  const vista = await E.verProyecto(db, LIA, a, pa);
  assert.equal(vista.tareas[0].respuestas[0].datos.trabajo, "Cotizaciones");
  assert.ok(vista.tareas.every((x) => !x.puedoEntregar && !x.puedoRevisar));
  const vencido = { ok: false, error: "vencido" };
  assert.deepEqual(await E.entregar(db, LIA, a, pa, "elegir", DATOS), vencido);
  assert.deepEqual(await E.agregarMiembro(db, LIA, a, { correo: "x@a.co", nombre: "x", rol: "integrante" }), vencido);

  await E.fijarAcceso(db, PABLO, a, "2099-01-01");
  await E.archivarMiembro(db, LIA, a, await id(a, INES));
  assert.equal(await E.verProyecto(db, INES, a, pa), undefined);
});

test("borrar la cuenta quita lo propio y conserva el trabajo compartido", async () => {
  const { db, a, pa } = await preparar();
  await E.entregar(db, INES, a, pa, "contexto", { nota: "compartido" });
  await E.entregar(db, INES, a, pa, "probar", { prueba: "propio" });
  await borrarDatosDeCuenta(db, "clerk_ines", [INES.email]);
  assert.equal(await E.verEquipo(db, INES, a), undefined);
  const vista = await E.verProyecto(db, LIA, a, pa);
  assert.equal(vista.tareas[4].respuestas.length, 0);
  assert.equal(vista.tareas[2].respuestas[0].nombre, "Cuenta borrada");
});

test("una respuesta que cabe en el campo no se corta por los saltos de línea", async () => {
  const { db, a, pa } = await preparar();
  // 2000 caracteres como los cuenta el campo. El formulario envía cada salto como dos.
  const enCampo = "a\n".repeat(998) + "fin.";
  assert.equal(enCampo.length, 2000);
  await E.entregar(db, LIA, a, pa, "elegir", { trabajo: enCampo.replace(/\n/g, "\r\n"), resultado: "ok" });
  assert.equal((await E.verProyecto(db, LIA, a, pa)).tareas[0].respuestas[0].datos.trabajo, enCampo);
});

test("un equipo lleva varios proyectos guiados, cada uno con su avance y sin mezclarse", async () => {
  const { db, a, b, pa } = await preparar();
  const OTRAS = [t("leer", "lider", "una", { campos: [campo("nota")] }), t("usar", "integrante", "cada-uno", { quienes: "integrantes" })];
  await db`insert into equipo_plantillas (slug, titulo, tareas, publicada) values ('segundo', 'Segundo', ${JSON.stringify(OTRAS)}::jsonb, true)`;
  await db`insert into equipo_plantillas (slug, titulo, tareas, publicada) values ('borrador', 'Borrador', ${JSON.stringify(OTRAS)}::jsonb, false)`;

  // Solo quien administra ve la lista, y solo las publicadas.
  assert.deepEqual((await E.plantillasPublicadas(db, PABLO)).map((x) => x.slug), ["base", "segundo"]);
  assert.equal(await E.plantillasPublicadas(db, LIA), undefined);

  const p2 = (await E.iniciarProyecto(db, PABLO, a, "segundo")).id;
  assert.notEqual(p2, pa);
  assert.equal((await E.iniciarProyecto(db, PABLO, a, "segundo")).id, p2); // iniciarlo dos veces no lo duplica
  assert.deepEqual(await E.iniciarProyecto(db, PABLO, a, "borrador"), { ok: false, error: "no-encontrado" });
  assert.deepEqual(await E.iniciarProyecto(db, INES, a, "segundo"), { ok: false, error: "sin-permiso" });
  assert.deepEqual((await E.verEquipo(db, RAUL, a)).proyectos.map((x) => x.titulo), ["Base", "Segundo"]);

  // Lo que se hace en uno no mueve el otro.
  await E.entregar(db, LIA, a, p2, "leer", { nota: "hecho" });
  assert.equal((await E.verProyecto(db, LIA, a, p2)).progreso.listas, 1);
  assert.equal((await E.verProyecto(db, LIA, a, pa)).progreso.listas, 0);
  assert.equal((await E.verProyecto(db, LIA, a, pa)).siguiente, "elegir");

  // El otro equipo no lo ve ni lo puede abrir.
  assert.equal(await E.verProyecto(db, OTRA, b, p2), undefined);
  assert.equal(await E.verProyecto(db, OTRA, a, p2), undefined);
  assert.equal((await E.verEquipo(db, OTRA, b)).proyectos.length, 1);

  const panel = await E.avanceDeEquipos(db, PABLO);
  assert.deepEqual(panel.find((x) => x.id === a).proyectos.map((x) => [x.slug, x.listas, x.total]), [["base", 0, 6], ["segundo", 1, 2]]);
});

test("lo siguiente respeta el orden: nadie salta a la última tarea si falta una anterior", async () => {
  const { db, a, pa } = await preparar();
  const ver = (p) => E.verProyecto(db, p, a, pa);
  await E.entregar(db, LIA, a, pa, "elegir", DATOS);
  await E.entregar(db, LIA, a, pa, "compartir", {});
  // La líder ya confirmó la 2, pero Raúl e Inés no. Antes le proponía la 6, Ajustar y aprobar.
  const lia = await ver(LIA);
  assert.equal(lia.siguiente, undefined);
  assert.equal(lia.esperando, "compartir");
  assert.equal((await ver(INES)).siguiente, "compartir");
  await E.entregar(db, RAUL, a, pa, "compartir", {});
  await E.entregar(db, INES, a, pa, "compartir", {});
  assert.equal((await ver(INES)).siguiente, "contexto");
  assert.equal((await ver(RAUL)).esperando, "contexto");
  // En revisión, a la líder le toca revisar y quien entregó espera.
  await E.entregar(db, INES, a, pa, "contexto", { nota: "v1" });
  assert.equal((await ver(LIA)).siguiente, "contexto");
  assert.equal((await ver(INES)).esperando, "contexto");
});

test("guías y sesiones: las escribe quien administra, las ve solo su equipo y van en orden", async () => {
  const { pg, db, a, b } = await preparar();
  const migracion = readFileSync(new URL("../db/016_equipo_sesiones.sql", import.meta.url), "utf8");
  await pg.exec(migracion);
  await pg.exec(migracion); // se puede correr dos veces
  const contenido = readFileSync(new URL("../db/027_equipo_contenido.sql", import.meta.url), "utf8");
  await pg.exec(contenido);
  await pg.exec(contenido);

  const s = (d) => E.guardarSesion(db, PABLO, a, d);
  const hecha = (await s({ tipo: "taller", titulo: "Taller 1", fecha: "2026-11-10", hecha: "on", resumen: "Base de Claude", enlace: "/presentaciones/taller-1" })).id;
  const proxima = (await s({ tipo: "reunion", titulo: "Sesión 3", fecha: "2027-01-20" })).id;
  await s({ tipo: "reunion", titulo: "Sesión 4", fecha: "" }); // por cuadrar
  await s({ tipo: "guia", titulo: "Guía 2", fecha: "2027-01-10", enlace: "https://ejemplo.co/guia" });
  await E.guardarSesion(db, PABLO, b, { tipo: "guia", titulo: "De B", fecha: "2027-01-01" });

  // Nadie más escribe, y lo que no cuadra no entra.
  assert.deepEqual(await E.guardarSesion(db, LIA, a, { tipo: "guia", titulo: "x" }), { ok: false, error: "sin-permiso" });
  assert.deepEqual(await s({ tipo: "otra", titulo: "x" }), { ok: false, error: "datos" });
  assert.deepEqual(await s({ tipo: "guia", titulo: "x", enlace: "javascript:alert(1)" }), { ok: false, error: "datos" });
  assert.deepEqual(await s({ tipo: "guia", titulo: "x", enlace: "//otro.co" }), { ok: false, error: "datos" });
  assert.deepEqual(await s({ tipo: "guia", titulo: "x", fecha: "2027-02-30" }), { ok: false, error: "datos" });
  // Editar cambia la misma fila. Desde otro equipo, la sesión no existe.
  assert.equal((await s({ id: proxima, tipo: "reunion", titulo: "Sesión 3", fecha: "2027-01-05" })).id, proxima);
  assert.deepEqual(await E.guardarSesion(db, PABLO, b, { id: proxima, tipo: "guia", titulo: "robada" }), { ok: false, error: "no-encontrado" });

  // Lo que falta arriba por fecha, lo sin fecha al final de eso, lo hecho debajo.
  const vista = await E.verSesiones(db, INES, a);
  assert.deepEqual(vista.map((x) => x.titulo), ["Sesión 3", "Guía 2", "Sesión 4", "Taller 1"]);
  assert.equal(vista.find((x) => x.titulo === "Taller 1").hecha, true);
  assert.equal(vista.find((x) => x.titulo === "Sesión 4").fecha, undefined);

  // Otro equipo y un desconocido no la ven. Quien administra sí.
  assert.equal(await E.verSesiones(db, OTRA, a), undefined);
  assert.equal(await E.verSesiones(db, NADIE, a), undefined);
  assert.deepEqual((await E.verSesiones(db, OTRA, b)).map((x) => x.titulo), ["De B"]);
  assert.equal((await E.verSesiones(db, PABLO, a)).length, 4);

  // Archivar la quita de la vista sin borrarla; otro equipo no puede archivarla.
  assert.deepEqual(await E.archivarSesion(db, PABLO, b, hecha), { ok: false, error: "no-encontrado" });
  assert.deepEqual(await E.archivarSesion(db, LIA, a, hecha), { ok: false, error: "sin-permiso" });
  assert.ok((await E.archivarSesion(db, PABLO, a, hecha)).ok);
  assert.equal((await E.verSesiones(db, LIA, a)).length, 3);
  assert.equal((await db`select count(*)::int as n from equipo_sesiones`)[0].n, 5);

});
