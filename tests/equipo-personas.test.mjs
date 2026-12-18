// Pruebas del corte B de LuciRMe Teams: invitar, enlace, estados, arranque y revisiones, contra PGlite.
// No llama a Clerk: el envío del correo se reemplaza por una función de prueba.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import * as E from "../src/lib/equipos.ts";
import * as X from "../src/lib/empresas.ts";
import * as P from "../src/lib/equipo-personas.ts";

const PABLO = { email: "admin@prueba.co" };
const ANA = { email: "ana@ferreteria.co" };
const TAREAS = [{ clave: "uno", titulo: "Uno", rol: "integrante", modo: "cada-uno", quienes: "todos", revision: false, instrucciones: "x", listoCuando: "x", campos: [] }];
const EMPRESA = { empresa: "Ferretería", nombre: "Ana", cargo: "Gerente", personas: "8", pais: "Colombia", plan: "asincrono" };

const preparar = async ({ activa = true } = {}) => {
  const pg = new PGlite();
  for (const m of ["012_equipos.sql", "016_equipo_sesiones.sql", "017_empresas_teams.sql", "018_equipo_invitar.sql", "019_equipo_cobro.sql", "020_equipo_evidencias.sql", "021_plan_ajustes.sql", "027_equipo_contenido.sql"]) {
    const sql = readFileSync(new URL(`../db/${m}`, import.meta.url), "utf8");
    await pg.exec(sql);
    await pg.exec(sql);
  }
  const db = async (partes, ...valores) => (await pg.query(partes.reduce((s, x, i) => s + "$" + i + x), valores)).rows;
  await db`insert into portal_admins values (${PABLO.email})`;
  await db`insert into equipo_plantillas (slug, titulo, intro, tareas, publicada) values ('base', 'Base', 'Intro', ${JSON.stringify(TAREAS)}::jsonb, true)`;
  const id = (await X.crearEmpresa(db, ANA, EMPRESA)).id;
  if (activa) assert.ok((await X.activarEmpresa(db, PABLO, id, "2099-12-31")).ok);
  return { pg, db, id };
};

test("leer una lista pegada: correo y nombre por línea, sin repetidos", () => {
  const filas = P.leerLista("Raúl Pérez <RAUL@ferreteria.co>\nines@ferreteria.co, Inés\n\nbasura sin correo\nraul@ferreteria.co");
  assert.deepEqual(filas.map((f) => [f.nombre, f.correo]), [["Raúl Pérez", "raul@ferreteria.co"], ["Inés", "ines@ferreteria.co"]]);
  assert.deepEqual(P.leerLista("Luz, luz@f.co, Ventas")[0], { nombre: "Luz", correo: "luz@f.co", rol: "integrante", area: "ventas" });
  assert.equal(P.leerLista("Ana Gómez; ana@f.co; servicio al cliente")[0].area, "servicio");
  assert.equal(P.leerLista("Ventas Ruiz, vr@f.co")[0].area, undefined, "una palabra dentro del nombre no es el área");
  assert.equal(P.leerLista(Array.from({ length: 80 }, (_, i) => `p${i}@x.co`).join("\n")).length, P.MAX_POR_LISTA);
});

test("el líder invita con rol y área; en prueba no se puede; el correo solo sale si se pide", async () => {
  const { db, id } = await preparar({ activa: false });
  const filas = [{ correo: "raul@ferreteria.co", nombre: "Raúl", rol: "integrante", area: "ventas" }];
  assert.deepEqual(await P.invitar(db, ANA, id, filas), { ok: false, error: "sin-permiso" });
  await X.activarEmpresa(db, PABLO, id, "2099-12-31");

  const enviados = [];
  const enviar = async (c) => { enviados.push(c); return "enviada"; };
  const r = await P.invitar(db, ANA, id, [...filas, { correo: "no-es-correo", rol: "integrante" }, { correo: "ines@ferreteria.co", rol: "jefe" }], enviar);
  assert.deepEqual(r.resultados.map((x) => [x.correo, x.estado, x.envio]), [
    ["raul@ferreteria.co", "agregada", "enviada"], ["no-es-correo", "error", undefined], ["ines@ferreteria.co", "error", undefined],
  ]);
  assert.deepEqual(enviados, ["raul@ferreteria.co"]);
  assert.equal((await P.invitar(db, ANA, id, filas)).resultados[0].estado, "ya-estaba");
  assert.equal((await P.invitar(db, ANA, id, [{ correo: "x@f.co", rol: "integrante" }])).resultados[0].envio, "sin-envio");

  const personas = await P.personasConEstado(db, ANA, id);
  const raul = personas.find((x) => x.correo === "raul@ferreteria.co");
  assert.equal(raul.area, "ventas");
  assert.equal(raul.estado, "invitada");
  // Raúl, como integrante, no invita ni ve estados.
  assert.deepEqual(await P.invitar(db, { email: "raul@ferreteria.co" }, id, filas), { ok: false, error: "no-encontrado" });
  assert.equal(await P.personasConEstado(db, { email: "raul@ferreteria.co" }, id), undefined);

  // Entra, entrega y después pasa 15 días quieto.
  await P.marcarIngreso(db, raul.id);
  assert.equal((await P.personasConEstado(db, ANA, id)).find((x) => x.id === raul.id).estado, "entro");
  const proyecto = (await E.iniciarProyecto(db, ANA, id, "base")).id;
  await E.entregar(db, { email: "raul@ferreteria.co" }, id, proyecto, "uno", {});
  assert.equal((await P.personasConEstado(db, ANA, id)).find((x) => x.id === raul.id).estado, "entrego");
  await db`update equipo_miembros set ultimo_ingreso_at = now() - interval '15 days' where id = ${raul.id}`;
  await db`update equipo_eventos set creado_at = now() - interval '15 days'`;
  assert.equal((await P.personasConEstado(db, ANA, id)).find((x) => x.id === raul.id).estado, "inactiva");
});

test("enlace de invitación: el dominio de la empresa entra solo, los demás piden y el líder decide", async () => {
  const { db, id } = await preparar();
  const { token } = await P.crearEnlace(db, ANA, id);
  assert.equal((await P.verEnlace(db, ANA, id)).dominio, "ferreteria.co");
  assert.equal(await P.verEnlace(db, { email: "nadie@x.co" }, id), undefined);

  assert.deepEqual(await P.unirse(db, { email: "luis@ferreteria.co" }, token, "Luis"), { ok: true, equipoId: id, como: "entro" });
  assert.equal((await E.accesoEquipo(db, { email: "luis@ferreteria.co" }, id)).rol, "integrante");
  assert.deepEqual(await P.unirse(db, { email: "luis@ferreteria.co" }, token, ""), { ok: true, equipoId: id, como: "miembro" });

  const extrano = { email: "amigo@gmail.com" };
  assert.deepEqual(await P.unirse(db, extrano, token, "Amigo"), { ok: true, equipoId: id, como: "solicitud" });
  assert.equal(await E.accesoEquipo(db, extrano, id), undefined);
  const [s] = await P.solicitudesDe(db, ANA, id);
  assert.equal(s.correo, "amigo@gmail.com");
  assert.equal(await P.solicitudesDe(db, extrano, id), undefined);
  assert.ok((await P.resolverSolicitud(db, ANA, id, s.id, "aprobar")).ok);
  assert.ok(await E.accesoEquipo(db, extrano, id));
  assert.deepEqual(await P.solicitudesDe(db, ANA, id), []);

  // Cambiar el enlace invalida el anterior. Un token inventado responde igual.
  await P.crearEnlace(db, ANA, id);
  assert.deepEqual(await P.unirse(db, { email: "otro@ferreteria.co" }, token, ""), { ok: false, error: "no-encontrado" });
  assert.deepEqual(await P.unirse(db, { email: "otro@ferreteria.co" }, "x".repeat(24), ""), { ok: false, error: "no-encontrado" });
});

test("con correo público el enlace nunca deja entrar solo, y en prueba no funciona", async () => {
  const { db } = await preparar();
  const gmail = { email: "dueno@gmail.com" };
  const id = (await X.crearEmpresa(db, gmail, { ...EMPRESA, empresa: "Tienda" })).id;
  assert.deepEqual(await P.crearEnlace(db, gmail, id), { ok: false, error: "sin-permiso" }, "en prueba no hay enlace");
  await X.activarEmpresa(db, PABLO, id, "2099-12-31");
  const { token } = await P.crearEnlace(db, gmail, id);
  assert.equal((await P.verEnlace(db, gmail, id)).dominio, "");
  assert.equal((await P.unirse(db, { email: "vecino@gmail.com" }, token, "")).como, "solicitud");
  // Si la empresa vuelve a prueba, el enlace deja de servir.
  await db`update equipo_empresas set estado = 'prueba' where equipo_id = ${id}`;
  assert.deepEqual(await P.unirse(db, { email: "otro@gmail.com" }, token, ""), { ok: false, error: "no-encontrado" });
});

test("ayuda según el plan y el cupo de 4 revisiones al mes del Asíncrono", async () => {
  const { db, id } = await preparar();
  assert.deepEqual(await P.ayudaDe(db, ANA, id), { tipo: "asincrono", usadas: 0, cupo: 4 });
  for (let n = 0; n < 4; n++) assert.ok((await P.pedirRevision(db, ANA, id, `Revisar la tarea ${n}`)).ok);
  assert.deepEqual(await P.pedirRevision(db, ANA, id, "Una más"), { ok: false, error: "sin-permiso" });
  assert.equal((await P.ayudaDe(db, ANA, id)).usadas, 4);
  const cola = await P.revisionesParaAdmin(db, PABLO);
  assert.equal(cola.length, 4);
  assert.equal(await P.revisionesParaAdmin(db, ANA), undefined);
  assert.ok((await P.marcarRevisionHecha(db, PABLO, cola[0].id)).ok);
  assert.equal((await P.revisionesParaAdmin(db, PABLO)).length, 3);
  // El mes pasado no cuenta.
  await db`update equipo_revisiones set created_at = now() - interval '40 days'`;
  assert.equal((await P.ayudaDe(db, ANA, id)).usadas, 0);

  await X.activarEmpresa(db, PABLO, id, "2099-12-31", "autonomo");
  assert.deepEqual(await P.ayudaDe(db, ANA, id), { tipo: "autonomo" });
  assert.deepEqual(await P.pedirRevision(db, ANA, id, "x"), { ok: false, error: "sin-permiso" });
  assert.deepEqual(await X.activarEmpresa(db, PABLO, id, "2099-12-31", "gratis"), { ok: false, error: "datos" });

  // Un equipo creado a mano es en vivo y muestra su próxima sesión.
  const manual = (await E.crearEquipo(db, PABLO, { nombre: "CM", hasta: "2099-01-01", liderCorreo: "l@cm.co", liderNombre: "L" })).id;
  assert.deepEqual(await P.ayudaDe(db, { email: "l@cm.co" }, manual), { tipo: "en-vivo", proxima: undefined });
  await E.guardarSesion(db, PABLO, manual, { tipo: "taller", titulo: "Taller 2", fecha: "2099-01-10" });
  assert.deepEqual((await P.ayudaDe(db, { email: "l@cm.co" }, manual)).proxima, { titulo: "Taller 2", fecha: "2099-01-10" });
  assert.equal(await P.ayudaDe(db, { email: "nadie@x.co" }, manual), undefined);
});

test("arranque E0 a E5 sale de lo que ya pasó", async () => {
  const { db, id } = await preparar();
  let pasos = await P.arranque(db, ANA, id, false);
  assert.deepEqual(pasos.map((x) => x.e), ["E0", "E1", "E2", "E3", "E4", "E5"]);
  assert.ok(pasos.every((x) => !x.hecho));
  await X.guardarBloque(db, ANA, id, 1, { sector: "comercial", queHace: "Vendemos" });
  for (const n of [2, 3, 4, 5]) await X.guardarBloque(db, ANA, id, n, {}, true);
  const filas = ["a", "b", "c"].map((x) => ({ correo: `${x}@ferreteria.co`, rol: "integrante" }));
  await P.invitar(db, ANA, id, filas);
  pasos = await P.arranque(db, ANA, id, true);
  assert.deepEqual(pasos.map((x) => x.hecho), [true, true, false, false, false, true]);
  assert.equal(await P.arranque(db, { email: "a@ferreteria.co" }, id, false), undefined);
});

test("el valor de las personas extra sigue el escalonado de Reglas", () => {
  assert.equal(P.valorExtra(10, "COP"), 0);
  assert.equal(P.valorExtra(50, "COP"), 15 * 12000 + 25 * 8000);
  assert.equal(P.valorExtra(60, "USD"), 15 * 5 + 25 * 4 + 10 * 2);
  assert.equal(P.formatoValor(380000, "COP"), "380.000 COP");
});
