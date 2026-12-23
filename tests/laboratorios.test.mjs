import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { labDe, LABORATORIOS, labPorNombre, LABS_PUBLICADOS } from "../src/data/laboratorios.ts";
import {
  avanzadaAlGenerar, citaEstaEn, devolverUso, formatoDe, guardarResultado, actualizarResultado, instruccionesDe, leerEntradas, mensajeDe, normalizar,
  premiarPrimerUso, puedeAbrir, reservarUso, resultadosDe, sistemaDe, soloAvanzada, tieneAvanzada, usosHoy,
} from "../src/lib/laboratorios.ts";
import { leerSaldo } from "../src/lib/puntos.ts";
import { exportarDatos, borrarDatosDeCuenta } from "../src/lib/cuenta-datos.ts";

const base = async () => {
  const pg = new PGlite();
  for (const f of readdirSync("db").filter((f) => f.endsWith(".sql")).sort()) {
    await pg.exec(readFileSync(`db/${f}`, "utf8").replace(/create extension[^;]*;/gi, ""));
  }
  const db = async (partes, ...valores) => (await pg.query(partes.reduce((t, p, i) => t + "$" + i + p), valores)).rows;
  const usuario = async (c) => (await db`insert into usuarios (clerk_user_id, email) values (${c}, ${c + "@x.co"}) returning id`)[0].id;
  return { db, usuario };
};

test("cada paso con laboratorio de los cinco caminos tiene el suyo, y los dos de Web entran solo con su sí", async () => {
  const pasos = await Promise.all(["presentaciones", "carrera", "imagenes", "informacion"].map((c) => import(`../src/data/${c}-camino.ts`)));
  const nombres = pasos.flatMap((m) => Object.values(m).filter(Array.isArray).flat()).map((p) => p?.laboratorio).filter(Boolean);
  assert.equal(nombres.length, 4);
  for (const n of nombres) assert.ok(labPorNombre(n), n);
  assert.equal(LABORATORIOS.length, 8);
  assert.deepEqual([...LABS_PUBLICADOS].sort(), LABORATORIOS.filter((l) => l.camino !== "web").map((l) => l.slug).sort());
  const web = await import("../src/data/web-camino.ts");
  for (const p of web.PASOS_WEB.filter((p) => p.laboratorio)) assert.ok(labPorNombre(p.laboratorio), p.laboratorio);
});

test("las entradas se recortan y lo obligatorio se pide", () => {
  const lab = labDe("sintesis-de-fuentes");
  const fuentes = [1, 2, 3, 4].map((n) => ({ nombre: "", texto: "x".repeat(7000) + n }));
  assert.deepEqual(leerEntradas(lab, { tema: "IA" }, false), { falta: "Para quién es la síntesis" });
  const gratis = leerEntradas(lab, { tema: "IA", lector: "Para mí", fuentes }, false);
  assert.equal(gratis.entradas.fuentes.length, 2);
  assert.equal(gratis.entradas.fuentes[0].texto.length, 6000);
  assert.equal(gratis.entradas.fuentes[1].nombre, "Fuente 2");
  assert.equal(leerEntradas(lab, { tema: "IA", lector: "Para mí", fuentes }, true).entradas.fuentes.length, 4);
  assert.match(mensajeDe(lab, gratis.entradas), /### Fuente Fuente 1/);
  assert.match(sistemaDe("instrucciones", "bloques"), /solo un objeto JSON/);
});

test("la cita solo pasa si está tal cual en la transcripción", () => {
  const texto = "Entrevista. A veces  pierdo toda la tarde armando el informe.";
  assert.ok(citaEstaEn("a veces pierdo toda la tarde armando el informe", texto));
  assert.ok(citaEstaEn("“pierdo toda la tarde”", texto));
  assert.ok(!citaEstaEn("pierdo toda la mañana armando el informe", texto));
  assert.ok(!citaEstaEn("la", texto));
  const r = normalizar("hallazgos", { hallazgos: [{ hallazgo: "Tarda", cita: "pierdo toda la tarde", tema: "informe" }, { hallazgo: "Inventado", cita: "odio mi trabajo entero" }] }, { codigo: "E1", transcripcion: texto });
  assert.deepEqual(r.hallazgos.map((h) => [h.entrevista, h.enTexto]), [["E1", true], ["E1", false]]);
});

test("lo que se repite exige dos entrevistas distintas", () => {
  const r = normalizar("grupos", { grupos: [{ hallazgo: "A", citas: [{ cita: "x", codigo: "E1" }, { cita: "y", codigo: "E1" }] }, { hallazgo: "B", citas: [{ cita: "x", codigo: "E1" }, { cita: "y", codigo: "E2" }] }] });
  assert.deepEqual(r.grupos.map((g) => g.hallazgo), ["B"]);
});

test("una respuesta sin lo principal no se muestra ni gasta", () => {
  assert.equal(normalizar("bloques", { bloques: [] }), null);
  assert.equal(normalizar("diapositivas", "hola"), null);
  assert.equal(normalizar("vacante", { porque: "x" }), null);
  assert.equal(normalizar("vacante", { encaje: 9 }).encaje, 5);
  const v = { bloques: [{ guion: "a", promptVideo: "p", comando: "c" }] };
  assert.equal(normalizar("video", v).bloques[0].promptVideo, "");
  assert.equal(normalizar("video", v, {}, true).bloques[0].comando, "c");
});

test("las instrucciones salen de la base, con la parte avanzada solo para quien la tiene", async () => {
  const { db } = await base();
  assert.equal(await instruccionesDe(db, "mi-contexto", false), undefined, "sin instrucciones no genera");
  await db`insert into laboratorio_instrucciones (lab, parte, texto) values ('comun','comun','C'), ('mi-contexto','gratis','G'), ('mi-contexto','avanzada','A')`;
  assert.equal(await instruccionesDe(db, "mi-contexto", false), "C\n\nG");
  assert.equal(await instruccionesDe(db, "mi-contexto", true), "C\n\nG\n\nA");
  assert.equal(await soloAvanzada(db, "mi-contexto"), "C\n\nA");
  assert.equal(await soloAvanzada(db, "presentaciones"), undefined);
});

test("en los labs con tablero o plan, la parte avanzada no entra al generar", () => {
  assert.equal(avanzadaAlGenerar(labDe("hallazgos-con-cita"), true), false);
  assert.equal(avanzadaAlGenerar(labDe("encaje-vacante"), true), false);
  assert.equal(avanzadaAlGenerar(labDe("mi-contexto"), true), true);
  assert.equal(avanzadaAlGenerar(labDe("mi-contexto"), false), false);
});

test("tres usos al día, y uno fallido se devuelve", async () => {
  const { db, usuario } = await base();
  const u = await usuario("ana");
  const ns = [];
  for (let i = 0; i < 4; i++) ns.push(await reservarUso(db, u, "mi-contexto", "2027-01-05"));
  assert.deepEqual(ns, [1, 2, 3, null]);
  await devolverUso(db, u, "mi-contexto", 3, "2027-01-05");
  assert.equal(await usosHoy(db, u, "mi-contexto", "2027-01-05"), 2);
  assert.equal(await reservarUso(db, u, "mi-contexto", "2027-01-05"), 3);
  assert.equal(await reservarUso(db, u, "mi-contexto", "2027-01-06"), 1);
  assert.equal(await reservarUso(db, u, "presentaciones", "2027-01-05"), 1);
});

test("el primer uso de cada laboratorio suma 50 puntos una sola vez", async () => {
  const { db, usuario } = await base();
  const u = await usuario("ana");
  assert.equal(await premiarPrimerUso(db, u, "mi-contexto"), 50);
  assert.equal(await premiarPrimerUso(db, u, "mi-contexto"), 0);
  assert.equal(await premiarPrimerUso(db, u, "presentaciones"), 50);
  assert.equal((await leerSaldo(db, "ana")).aprendizaje, 100);
});

test("la parte avanzada se abre con el producto del camino o con Premium", async () => {
  const { db, usuario } = await base();
  const u = await usuario("ana");
  const lab = labDe("video-30-segundos");
  assert.equal(await tieneAvanzada(db, u, lab), false);
  await db`insert into derechos (usuario_id, contenido_slug, origen) values (${u}, 'atajos-visuales', 'invitacion') on conflict do nothing`.catch(async () => {
    await db`insert into contenidos (slug, tipo) values ('atajos-visuales','guia') on conflict do nothing`;
    await db`insert into derechos (usuario_id, contenido_slug, origen) values (${u}, 'atajos-visuales', 'invitacion')`;
  });
  assert.equal(await tieneAvanzada(db, u, lab), true);
  assert.equal(await tieneAvanzada(db, u, labDe("presentaciones")), false);
});

test("con Premium se abren todas las partes avanzadas y el laboratorio solo Premium", async () => {
  const { db, usuario } = await base();
  const u = await usuario("ana");
  const web = labDe("revisa-pagina");
  assert.equal(await puedeAbrir(db, u, web), false);
  assert.equal(await puedeAbrir(db, undefined, web), false);
  assert.equal(await puedeAbrir(db, u, labDe("textos-pagina")), true);
  await db`insert into premium_personas (usuario_id, proveedor) values (${u}, 'polar')`;
  assert.equal(await puedeAbrir(db, u, web), true);
  for (const l of LABORATORIOS.filter((l) => l.avanzada)) assert.equal(await tieneAvanzada(db, u, l), true, l.slug);
});

test("presentaciones con la parte avanzada conserva notas, respuestas y resumen, y sin ella no", () => {
  const crudo = { mensajes: ["m"], diapositivas: [{ titulo: "t", ideas: ["i"], dato: "d", nota: "n" }], preguntas: ["q"], respuestas: ["r"], resumen: "s" };
  const con = normalizar("diapositivas", crudo, {}, true);
  assert.equal(con.diapositivas[0].nota, "n");
  assert.deepEqual([con.respuestas, con.resumen], [["r"], "s"]);
  const sin = normalizar("diapositivas", crudo, {}, false);
  assert.equal("nota" in sin.diapositivas[0], false);
  assert.equal("resumen" in sin, false);
  assert.equal(avanzadaAlGenerar(labDe("presentaciones"), true), true);
});

test("lo guardado es de cada persona, se exporta y se borra con la cuenta", async () => {
  const { db, usuario } = await base();
  const ana = await usuario("ana");
  const beto = await usuario("beto");
  const id = await guardarResultado(db, ana, "mi-contexto", "Informe", { bloques: [] });
  assert.equal(await actualizarResultado(db, beto, id, { bloques: [1] }), false, "otra persona no lo cambia");
  assert.equal(await actualizarResultado(db, ana, id, { bloques: [1] }), true);
  assert.equal(await actualizarResultado(db, ana, "no-es-id", {}), false);
  assert.equal((await resultadosDe(db, beto, "mi-contexto")).length, 0);
  assert.equal((await exportarDatos(db, "ana", [])).laboratorios.length, 1);
  await borrarDatosDeCuenta(db, "ana");
  assert.equal((await db`select count(*)::int as n from laboratorio_resultados`)[0].n, 0);
});

test("los laboratorios Web arman sus bloques desde campos con nombre", () => {
  const textos = normalizar(formatoDe(labDe("textos-pagina")), { titulo: "T", subtitulo: "S", beneficios: ["a", "b", "c"], pasos: ["1"], sobreMi: "yo", preguntas: [{ pregunta: "¿P?", respuesta: "" }], boton: "B" });
  assert.deepEqual(textos.bloques.map((b) => b.titulo), ["Título", "Subtítulo", "Tres beneficios", "Cómo funciona", "Sobre mí", "Preguntas frecuentes", "Texto del botón"]);
  assert.equal(textos.bloques[5].texto, "¿P?\nPor confirmar");
  assert.equal(normalizar("textosPagina", { titulo: "T" }), null);
  assert.equal(formatoDe(labDe("mi-contexto")), "bloques");
});
