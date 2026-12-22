// Sugerencias por reglas con su progreso (Plan con IA, cortes 3 y 4, 19 dic 2026). Contra un Postgres real en memoria
// (PGlite). Personas y equipos de mentira. Las tablas de cuentas van simplificadas: solo las columnas que se leen.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import * as S from "../src/lib/sugerencias.ts";
import * as E from "../src/lib/equipos.ts";
import { CATALOGO, publicadas, piezaDePlantilla } from "../src/data/catalogo.ts";
import { PARAMETROS } from "../src/data/parametros.ts";

const leer = (n) => readFileSync(new URL(`../db/${n}`, import.meta.url), "utf8");
const PABLO = { email: "admin@prueba.co" }, LIA = { email: "lia@a.co" }, RAUL = { email: "raul@a.co" }, OTRA = { email: "lider@b.co" };
const DIA = 86_400_000;
const despues = (dias) => new Date(Date.now() + dias * DIA);
const esPago = (t) => t.pieza.acceso === "pago" || t.pieza.acceso === "premium";

const preparar = async () => {
  const pg = new PGlite();
  await pg.exec(`
    create table usuarios (id uuid primary key default gen_random_uuid(), clerk_user_id text unique);
    create table progreso (usuario_id uuid not null, contenido_slug text not null, estado text not null, actualizado_at timestamptz not null default now(), primary key (usuario_id, contenido_slug));
    create table derechos (usuario_id uuid not null, contenido_slug text not null, hasta timestamptz);
    create table rutas_personas (usuario_id uuid primary key, temas text[] not null default '{}', ia text);
  `);
  for (const n of ["012_equipos.sql", "017_empresas_teams.sql", "029_sugerencias.sql"]) await pg.exec(leer(n));
  const db = async (partes, ...valores) => (await pg.query(partes.reduce((s, x, i) => s + "$" + i + x), valores)).rows;
  const [ana] = await db`insert into usuarios (clerk_user_id) values ('user_ana') returning id`;
  const [beto] = await db`insert into usuarios (clerk_user_id) values ('user_beto') returning id`;
  await db`insert into rutas_personas (usuario_id, temas, ia) values (${ana.id}, ${["estudiar"]}, 'chatgpt')`;
  await db`insert into portal_admins values (${PABLO.email})`;
  return { db, ana: ana.id, beto: beto.id };
};
const aplicar = (db, u, slug, dias = 0) =>
  db`insert into progreso (usuario_id, contenido_slug, estado, actualizado_at) values (${u}, ${slug}, 'aplicada', ${new Date(Date.now() - dias * DIA)})
     on conflict (usuario_id, contenido_slug) do update set estado = 'aplicada', actualizado_at = excluded.actualizado_at`;

test("personas: sin pasos no hay sugerencias; al terminar un paso salen 3 con su porqué y 1 Recomendada", async () => {
  const { db, ana } = await preparar();
  const vacia = await S.paraSeguirPersona(db, ana);
  assert.deepEqual(vacia.visibles, []);

  await aplicar(db, ana, "guia-notebooklm");
  const r = await S.paraSeguirPersona(db, ana);
  assert.equal(r.visibles.length, PARAMETROS.personas.sugerenciasVisibles);
  assert.equal(r.visibles.filter((t) => t.recomendada).length, 1);
  assert.ok(r.visibles.filter(esPago).length <= 1);
  for (const t of r.visibles) {
    assert.match(t.por, /^Porque terminaste Guía de Gemini Notebook/);
    assert.equal(t.estado, "sugerida");
    // Solo piezas publicadas del catálogo, y ninguna es un paso de un camino (esos salen solos en la ruta).
    assert.ok(publicadas().some((p) => p.id === t.pieza.id));
    assert.ok(!CATALOGO.filter((p) => p.tipo === "camino").some((c) => c.incluye.includes(t.pieza.id)));
  }
  // Leer otra vez no suma más: siguen 3, las mismas.
  const otra = await S.paraSeguirPersona(db, ana);
  assert.deepEqual(otra.visibles.map((t) => t.id), r.visibles.map((t) => t.id));
  assert.equal((await db`select count(*)::int as n from sugerencias`)[0].n, 3);
});

test("personas: al terminar la parte gratis de un camino entra su producto de pago, y nunca más de 1 de pago", async () => {
  const { db, ana } = await preparar();
  for (const slug of ["ruta-evidencia-paso-0", "ruta-evidencia-paso-1"]) await aplicar(db, ana, slug);
  const gratis = (await import("../src/data/caminos-con-ejemplos.ts")).CAMINOS_VISIBLES.find((c) => c.slug === "evidencia");
  // El camino Evidencia se termina con sus pasos gratis reales.
  for (const p of gratis.pasos.filter((x) => x.acceso !== "de-pago" && x.acceso !== "o-con-invitaciones" && x.acceso !== "cierre-por-definir")) await aplicar(db, ana, p.slug);
  const r = await S.paraSeguirPersona(db, ana);
  assert.equal(r.visibles.filter(esPago).length, 1);
  assert.ok(r.visibles.some((t) => t.pieza.id === "producto:kit-evidencia"));
  // La de pago no es la Recomendada mientras haya una gratis (P2).
  assert.equal(r.visibles.find((t) => t.recomendada).pieza.acceso, "gratis");

  // Comprado: el producto no vuelve a sugerirse.
  const { db: db2, ana: ana2 } = await preparar();
  for (const p of gratis.pasos.filter((x) => x.acceso !== "de-pago" && x.acceso !== "o-con-invitaciones" && x.acceso !== "cierre-por-definir")) await aplicar(db2, ana2, p.slug);
  await db2`insert into derechos (usuario_id, contenido_slug) values (${ana2}, 'kit-evidencia')`;
  assert.ok(!(await S.paraSeguirPersona(db2, ana2)).visibles.some((t) => t.pieza.id === "producto:kit-evidencia"));
});

test("personas: Ahora no con motivo, no vuelve en 30 días; nunca algo ya hecho", async () => {
  const { db, ana } = await preparar();
  await aplicar(db, ana, "guia-notebooklm");
  const r = await S.paraSeguirPersona(db, ana);
  const quitada = r.visibles[0];
  // Sin motivo válido no se descarta.
  assert.equal(await S.actuar(db, "personas", ana, quitada.id, "descartar", "porque si"), undefined);
  assert.ok(await S.actuar(db, "personas", ana, quitada.id, "descartar", "no-me-sirve"));
  const [fila] = await db`select estado, motivo from sugerencias where id = ${quitada.id}`;
  assert.deepEqual([fila.estado, fila.motivo], ["descartada", "no-me-sirve"]);
  const r2 = await S.paraSeguirPersona(db, ana);
  assert.equal(r2.visibles.length, 3);
  assert.ok(!r2.visibles.some((t) => t.pieza.id === quitada.pieza.id));
  // A los 29 días sigue sin volver; a los 31 puede volver.
  assert.ok(!(await S.paraSeguirPersona(db, ana, despues(29))).visibles.some((t) => t.pieza.id === quitada.pieza.id));
  const tarde = await S.paraSeguirPersona(db, ana, despues(31));
  // Las sugeridas que nadie tocó en 30 días vencieron, y se llenó de nuevo.
  assert.equal(tarde.visibles.length, 3);
  assert.ok(tarde.visibles.some((t) => t.pieza.id === quitada.pieza.id));

  // Lo que ya aplicó no se sugiere.
  const { db: db2, ana: ana2 } = await preparar();
  await aplicar(db2, ana2, "guia-notebooklm");
  const primera = (await S.paraSeguirPersona(db2, ana2)).visibles[0];
  await db2`delete from sugerencias`;
  await aplicar(db2, ana2, S.slugDe(primera.pieza.id));
  await aplicar(db2, ana2, "guia-notebooklm"); // sigue siendo el último paso
  await db2`update progreso set actualizado_at = now() + interval '1 second' where contenido_slug = 'guia-notebooklm'`;
  assert.ok(!(await S.paraSeguirPersona(db2, ana2)).visibles.some((t) => t.pieza.id === primera.pieza.id));
});

test("personas: la barra avanza sola al abrir; La usé la termina y pasa a Hechas", async () => {
  const { db, ana } = await preparar();
  await aplicar(db, ana, "guia-notebooklm");
  const t = (await S.paraSeguirPersona(db, ana)).visibles.find((x) => !esPago(x) && ["guia", "articulo", "prompt", "herramienta", "recurso"].includes(x.pieza.tipo));
  assert.deepEqual([t.avance.hecho, t.avance.total], [0, 2]);
  // La usé solo después de agregarla a su plan.
  assert.equal(await S.actuar(db, "personas", ana, t.id, "usada"), undefined);
  assert.ok(await S.actuar(db, "personas", ana, t.id, "agregar"));
  assert.ok(await S.actuar(db, "personas", ana, t.id, "abrir"));
  let x = (await S.paraSeguirPersona(db, ana)).visibles.find((y) => y.id === t.id);
  assert.deepEqual([x.estado, x.avance.hecho, x.avance.siguiente.accion], ["en-curso", 1, "usada"]);
  assert.ok(await S.actuar(db, "personas", ana, t.id, "usada"));
  const r = await S.paraSeguirPersona(db, ana);
  assert.deepEqual(r.hechasAhora.map((y) => y.id), [t.id]);
  assert.ok(!r.visibles.some((y) => y.id === t.id));
  assert.equal(r.todas.find((y) => y.id === t.id).estado, "hecha");
  // Hecha no vuelve a sugerirse, ni pasados los 30 días.
  assert.ok(!(await S.paraSeguirPersona(db, ana, despues(40))).visibles.some((y) => y.pieza.id === t.pieza.id));

  // Un paso sugerido avanza solo cuando se aplica, sin que nadie lo marque.
  const paso = CATALOGO.find((p) => p.tipo === "paso" && p.estado === "publicada");
  const av0 = S.avanceDe(paso, { etapa: 0 }, { ...S.SIN_MEDIDO, progreso: {} });
  const av1 = S.avanceDe(paso, { etapa: 0 }, { ...S.SIN_MEDIDO, progreso: { [S.slugDe(paso.id)]: "aplicada" } });
  assert.deepEqual([av0.hecho, av1.hecho, av1.total], [0, 1, 1]);
});

test("personas: si la pieza deja de estar publicada, la sugerencia vence sin aviso", async () => {
  const { db, ana } = await preparar();
  await aplicar(db, ana, "guia-notebooklm");
  await db`insert into sugerencias (espacio, dueno_id, pieza_id, por, origen, estado, parametros_version)
           values ('personas', ${ana}, 'guia:ya-no-existe', 'Porque sí.', 'reglas', 'agregada', 2)`;
  const r = await S.paraSeguirPersona(db, ana);
  assert.ok(!r.visibles.some((t) => t.pieza.id === "guia:ya-no-existe"));
  assert.equal((await db`select estado from sugerencias where pieza_id = 'guia:ya-no-existe'`)[0].estado, "vencida");
});

test("personas: lo de una cuenta no se ve ni se toca desde otra", async () => {
  const { db, ana, beto } = await preparar();
  await aplicar(db, ana, "guia-notebooklm");
  const deAna = (await S.paraSeguirPersona(db, ana)).visibles;
  assert.deepEqual((await S.paraSeguirPersona(db, beto)).visibles, []);
  for (const accion of ["agregar", "abrir", "usada", "quitar"]) assert.equal(await S.actuar(db, "personas", beto, deAna[0].id, accion), undefined);
  assert.equal(await S.actuar(db, "personas", beto, deAna[0].id, "descartar", "no-me-sirve"), undefined);
  assert.equal(await S.direccionDe(db, "personas", beto, deAna[0].id), undefined);
  // Ni desde el espacio de empresas con el mismo id de dueño.
  assert.equal(await S.actuar(db, "empresas", ana, deAna[0].id, "agregar"), undefined);
  assert.equal((await db`select estado from sugerencias where id = ${deAna[0].id}`)[0].estado, "sugerida");
  // La dirección es siempre de la web.
  assert.ok((await S.direccionDe(db, "personas", ana, deAna[0].id)).startsWith("/"));
});

test("teams: al terminar una tarea, el siguiente proyecto guiado, un conector del plan y un recurso; aislado por equipo", async () => {
  const { db } = await preparar();
  const a = (await E.crearEquipo(db, PABLO, { nombre: "A", hasta: "2099-12-31", liderCorreo: LIA.email, liderNombre: "Lía" })).id;
  const b = (await E.crearEquipo(db, PABLO, { nombre: "B", hasta: "2099-12-31", liderCorreo: OTRA.email, liderNombre: "Otra" })).id;
  await E.agregarMiembro(db, LIA, a, { correo: RAUL.email, nombre: "Raúl", rol: "integrante" });
  const tareas = [{ clave: "uno", titulo: "Escribir el contexto", rol: "integrante", modo: "una", revision: false, instrucciones: "x", listoCuando: "", campos: [] }];
  await db`insert into equipo_plantillas (slug, titulo, intro, tareas, publicada) values ('base', 'Base', 'Seis tareas', ${JSON.stringify(tareas)}, true), ('dos', 'Proyecto dos', 'Otra', ${JSON.stringify(tareas)}, true)`;
  const cat = [...CATALOGO, piezaDePlantilla({ slug: "base", titulo: "Base", intro: "x", tareas: 1 }), piezaDePlantilla({ slug: "dos", titulo: "Proyecto dos", intro: "x", tareas: 1 })];
  const pa = (await E.iniciarProyecto(db, LIA, a, "base")).id;
  await db`insert into equipo_planes (equipo_id, datos, origen, estado) values (${a}, ${JSON.stringify({ conectores: [{ clave: "slack", por: "x" }] })}, 'ia', 'aprobado')`;

  // Sin tareas listas no hay nada.
  assert.deepEqual((await S.paraSeguirEquipo(db, a, cat)).visibles, []);
  await E.entregar(db, RAUL, a, pa, "uno", {});
  const r = await S.paraSeguirEquipo(db, a, cat);
  assert.deepEqual(r.visibles.map((t) => t.pieza.id).slice(0, 2), ["proyecto-guiado:dos", "conector:slack"]);
  assert.equal(r.visibles.length, 3);
  assert.match(r.visibles[0].por, /^Porque terminaron Escribir el contexto/);
  assert.equal(r.visibles.filter((t) => t.recomendada).length, 1);
  // El proyecto ya iniciado no se sugiere.
  assert.ok(!r.visibles.some((t) => t.pieza.id === "proyecto-guiado:base"));

  // El conector avanza por etapas solo cuando está en su plan.
  const k = r.visibles.find((t) => t.pieza.id === "conector:slack");
  assert.equal(await S.actuar(db, "empresas", a, k.id, "etapa"), undefined);
  await S.actuar(db, "empresas", a, k.id, "agregar");
  assert.equal((await S.actuar(db, "empresas", a, k.id, "etapa")).etapa, 1);
  let x = (await S.paraSeguirEquipo(db, a, cat)).visibles.find((t) => t.id === k.id);
  assert.deepEqual([x.estado, x.avance.hecho, x.avance.total], ["en-curso", 1, 2]);
  await S.actuar(db, "empresas", a, k.id, "etapa");
  assert.equal((await S.paraSeguirEquipo(db, a, cat)).todas.find((t) => t.id === k.id).estado, "hecha");

  // El proyecto guiado avanza con sus tareas listas.
  const pg = r.visibles.find((t) => t.pieza.id === "proyecto-guiado:dos");
  await S.actuar(db, "empresas", a, pg.id, "agregar");
  const pd = (await E.iniciarProyecto(db, LIA, a, "dos")).id;
  x = (await S.paraSeguirEquipo(db, a, cat)).visibles.find((t) => t.id === pg.id);
  assert.deepEqual([x.avance.hecho, x.avance.total], [0, 1]);
  await E.entregar(db, RAUL, a, pd, "uno", {});
  assert.equal((await S.paraSeguirEquipo(db, a, cat)).todas.find((t) => t.id === pg.id).estado, "hecha");

  // El equipo B no ve ni toca lo del A.
  assert.deepEqual((await S.paraSeguirEquipo(db, b, cat)).visibles, []);
  const deA = (await S.paraSeguirEquipo(db, a, cat)).visibles[0];
  assert.equal(await S.actuar(db, "empresas", b, deA.id, "agregar"), undefined);
  assert.equal(await S.direccionDe(db, "empresas", b, deA.id, cat), undefined);
});

test("teams: Pablo empuja una sugerencia a mano y sale primero; solo piezas del catálogo para empresas", async () => {
  const { db } = await preparar();
  const a = (await E.crearEquipo(db, PABLO, { nombre: "A", hasta: "2099-12-31", liderCorreo: LIA.email, liderNombre: "Lía" })).id;
  const deEmpresas = publicadas().find((p) => p.tipo === "guia" && p.espacios.includes("empresas"));
  const soloPersonas = publicadas().find((p) => p.tipo === "producto");
  assert.equal(await S.sugerirAMano(db, a, soloPersonas.id, "Porque sí.", CATALOGO), false);
  assert.equal(await S.sugerirAMano(db, a, "guia:inventada", "Porque sí.", CATALOGO), false);
  assert.equal(await S.sugerirAMano(db, a, deEmpresas.id, "", CATALOGO), false);
  assert.equal(await S.sugerirAMano(db, a, deEmpresas.id, "Porque lo hablamos en la sesión.", CATALOGO), true);
  // Una sola activa por pieza.
  assert.equal(await S.sugerirAMano(db, a, deEmpresas.id, "Otra vez.", CATALOGO), false);
  const r = await S.paraSeguirEquipo(db, a, CATALOGO);
  assert.deepEqual([r.visibles[0].pieza.id, r.visibles[0].origen, r.visibles[0].por], [deEmpresas.id, "pablo", "Porque lo hablamos en la sesión."]);
});

test("muestras: tres tarjetas, una Recomendada y como mucho una de pago", () => {
  for (const m of [S.muestraPersona(), S.muestraEquipo()]) {
    assert.equal(m.visibles.length, 3);
    assert.equal(m.visibles.filter((t) => t.recomendada).length, 1);
    assert.ok(m.visibles.filter(esPago).length <= 1);
  }
  assert.deepEqual(S.muestraPersona(true).visibles, []);
});
