// Guías y sesiones en el portal de proyectos a la medida (db/028, 19 dic 2026).
// Contra un Postgres real en memoria (PGlite). Los textos son de mentira.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import * as S from "../src/lib/portal-sesiones.ts";

const PABLO = { email: "admin@prueba.co" }, ANA = { email: "ana@a.co" }, OTRO = { email: "otro@b.co" };
const leer = (n) => readFileSync(new URL(`../db/${n}`, import.meta.url), "utf8");

const preparar = async () => {
  const pg = new PGlite();
  for (const n of ["003_portal.sql", "004_portal_fases.sql", "005_portal_propuesta.sql", "006_portal_enlaces.sql",
    "007_portal_orden_editable.sql", "028_portal_sesiones.sql", "028_portal_sesiones.sql"]) await pg.exec(leer(n));
  const db = async (partes, ...valores) => (await pg.query(partes.reduce((s, x, i) => s + "$" + i + x), valores)).rows;
  await db`insert into portal_admins values (${PABLO.email})`;
  const [a] = await db`insert into portal_clientes (nombre) values ('Cliente A') returning id`;
  const [b] = await db`insert into portal_clientes (nombre) values ('Cliente B') returning id`;
  const [p] = await db`insert into portal_proyectos (cliente_id, nombre) values (${a.id}, 'Proyecto A') returning id`;
  const [q] = await db`insert into portal_proyectos (cliente_id, nombre) values (${b.id}, 'Proyecto B') returning id`;
  await db`insert into portal_miembros (cliente_id, email, nombre) values (${a.id}, ${ANA.email}, 'Ana')`;
  await db`insert into portal_miembros (cliente_id, email, nombre) values (${b.id}, ${OTRO.email}, 'Otro')`;
  return { db, p: p.id, q: q.id, clienteA: a.id };
};

test("solo quien administra crea, cambia y archiva; el cliente ve las de su proyecto", async () => {
  const { db, p, q } = await preparar();
  assert.deepEqual(await S.guardarSesion(db, ANA, p, { tipo: "guia", titulo: "x" }), { ok: false, error: "sin-permiso" });
  assert.deepEqual(await S.guardarSesion(db, PABLO, p, { tipo: "charla", titulo: "x" }), { ok: false, error: "datos" });
  assert.deepEqual(await S.guardarSesion(db, PABLO, p, { tipo: "guia", titulo: "" }), { ok: false, error: "datos" });
  assert.deepEqual(await S.guardarSesion(db, PABLO, p, { tipo: "guia", titulo: "x", fecha: "2026-02-30" }), { ok: false, error: "datos" });
  assert.deepEqual(await S.guardarSesion(db, PABLO, p, { tipo: "guia", titulo: "x", enlace: "javascript:alert(1)" }), { ok: false, error: "datos" });

  const guia = (await S.guardarSesion(db, PABLO, p, { tipo: "guia", titulo: "Guía de arranque", resumen: "Corta", contenido: "## Paso 1\nHacer algo", enlace: "/presentaciones/x" })).id;
  const reunion = (await S.guardarSesion(db, PABLO, p, { tipo: "reunion", titulo: "Reunión de cierre", fecha: "2026-12-04", hecha: "on" })).id;
  const taller = (await S.guardarSesion(db, PABLO, p, { tipo: "taller", titulo: "Taller", fecha: "2027-01-10" })).id;
  assert.ok(guia && reunion && taller);

  // Lo que falta arriba con fecha primero; lo hecho abajo.
  const vistas = await S.verSesiones(db, ANA, p);
  assert.deepEqual(vistas.map((s) => s.titulo), ["Taller", "Guía de arranque", "Reunión de cierre"]);
  assert.equal(vistas[2].hecha, true);
  assert.equal((await S.verGuia(db, ANA, p, guia)).contenido, "## Paso 1\nHacer algo");

  // Un proyecto ajeno se ve igual que uno que no existe, desde los dos lados.
  assert.equal(await S.verSesiones(db, OTRO, p), undefined);
  assert.equal(await S.verGuia(db, OTRO, p, guia), undefined);
  assert.deepEqual(await S.verSesiones(db, OTRO, q), []);
  assert.deepEqual(await S.guardarSesion(db, PABLO, q, { id: guia, tipo: "guia", titulo: "robada" }), { ok: false, error: "no-encontrado" });

  // Cambiar sin texto completo conserva el que tenía.
  assert.ok((await S.guardarSesion(db, PABLO, p, { id: guia, tipo: "guia", titulo: "Guía de arranque v2" })).ok);
  assert.equal((await S.verGuia(db, PABLO, p, guia)).contenido, "## Paso 1\nHacer algo");

  // Archivar la quita de la vista; un miembro no puede.
  assert.deepEqual(await S.archivarSesion(db, ANA, p, taller), { ok: false, error: "sin-permiso" });
  assert.deepEqual(await S.archivarSesion(db, PABLO, p, taller), { ok: true });
  assert.deepEqual(await S.archivarSesion(db, PABLO, p, taller), { ok: false, error: "no-encontrado" });
  assert.equal((await S.verSesiones(db, ANA, p)).length, 2);
});

test("en un cliente archivado no se crean sesiones y el cliente deja de verlas", async () => {
  const { db, p, clienteA } = await preparar();
  assert.ok((await S.guardarSesion(db, PABLO, p, { tipo: "reunion", titulo: "Antes" })).ok);
  await db`update portal_clientes set archivado_at = now() where id = ${clienteA}`;
  assert.deepEqual(await S.guardarSesion(db, PABLO, p, { tipo: "reunion", titulo: "Después" }), { ok: false, error: "no-encontrado" });
  assert.equal(await S.verSesiones(db, ANA, p), undefined);
  assert.equal((await S.verSesiones(db, PABLO, p)).length, 1);
});
