// Pruebas del catálogo único y de los parámetros de Pablo (Plan con IA, cortes 1 y 2, 19 dic 2026).
// Criterios de aceptación de la tarea en Notion: cada pieza publicada una sola vez con tipo, acceso, espacios y url;
// la ruta de personas y el plan de Teams dan lo mismo que antes; cambiar un parámetro cambia el resultado.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  ACCESOS, CATALOGO, catalogoCompleto, caminosDelCatalogo, conectoresDelCatalogo, conteoPorTipo, ESPACIOS, faltantes,
  piezaDePlantilla, piezaDeSesion, publicadas, TIPOS_PIEZA,
} from "../src/data/catalogo.ts";
import { LISTA_PARAMETROS, PARAMETROS } from "../src/data/parametros.ts";
import { armarRuta, caminosDeRuta } from "../src/data/ruta-personas.ts";
import { limpiarPlan, planBase } from "../src/lib/plan-ia.ts";
import { MAX_INICIATIVAS, MAX_REGENERACIONES } from "../src/lib/empresas.ts";
import { CAMINOS_VISIBLES } from "../src/data/caminos-con-ejemplos.ts";
import { RECURSOS } from "../src/data/recursos.ts";
import { GUIAS_CAMINO } from "../src/data/guias-camino.ts";
import { publicados } from "../src/data/biblioteca.js";
import { PROMPTS } from "../src/data/prompts.ts";
import { CONECTORES } from "../src/data/empresas-teams.ts";
import { contextosDePrueba, fotoRuta, fotoTeams, huella, respuestasDePrueba } from "./foto-plan.mjs";

const conCopia = (cambio) => {
  const p = structuredClone({ ...PARAMETROS, personas: { ...PARAMETROS.personas, pasosPorSemana: { ...PARAMETROS.personas.pasosPorSemana } } });
  p.personas.pasosPorSemana["2h"] = Infinity;
  cambio(p);
  return p;
};

// ---------------------------------------------------------------------------------------------
// Corte 1. Catálogo
// ---------------------------------------------------------------------------------------------

test("catálogo: cada pieza aparece una sola vez, por id y por dirección", () => {
  const ids = CATALOGO.map((p) => p.id), urls = CATALOGO.map((p) => p.url);
  assert.equal(new Set(ids).size, ids.length, "hay ids repetidos");
  assert.equal(new Set(urls).size, urls.length, "hay direcciones repetidas");
});

test("catálogo: cada pieza publicada tiene tipo, acceso, espacios y url de la lista cerrada", () => {
  for (const p of publicadas()) {
    assert.ok(TIPOS_PIEZA.includes(p.tipo), `${p.id} tipo`);
    assert.ok(ACCESOS.includes(p.acceso), `${p.id} acceso`);
    assert.ok(p.espacios.length && p.espacios.every((e) => ESPACIOS.includes(e)), `${p.id} espacios`);
    assert.match(p.url, /^\//, `${p.id} url`);
    assert.ok(p.titulo, `${p.id} título`);
    assert.ok(p.fuente, `${p.id} fuente`);
    for (const id of [...p.requiere, ...p.sigue, ...(p.incluye ?? [])]) assert.ok(CATALOGO.some((x) => x.id === id), `${p.id} apunta a ${id}`);
  }
});

test("catálogo: están todas las piezas de cada archivo de origen", () => {
  const urls = new Set(CATALOGO.map((p) => p.url));
  for (const c of CAMINOS_VISIBLES) for (const paso of c.pasos) assert.ok(urls.has(paso.url), `paso ${paso.slug}`);
  for (const r of RECURSOS) assert.ok(urls.has(r.url), `recurso ${r.slug}`);
  for (const g of GUIAS_CAMINO) assert.ok(urls.has(g.url), `guía ${g.slug}`);
  for (const a of publicados()) assert.ok(urls.has(`/biblioteca/${a.slug}`), `artículo ${a.slug}`);
  for (const p of PROMPTS) assert.ok(urls.has(`/recursos/prompts#texto-${p.slug}`), `prompt ${p.slug}`);
  assert.equal(CATALOGO.filter((p) => p.tipo === "conector").length, CONECTORES.length);
  assert.equal(CATALOGO.filter((p) => p.tipo === "camino").length, CAMINOS_VISIBLES.length);
});

test("catálogo: los productos de pago son solo de personas y los pasos de pago de Claude y Evidencia piden su producto", () => {
  const productos = CATALOGO.filter((p) => p.tipo === "producto");
  assert.ok(productos.length >= 7);
  for (const p of productos) assert.deepEqual(p.espacios, ["personas"], p.id);
  const kit = CATALOGO.find((p) => p.id === "producto:kit-evidencia");
  assert.deepEqual(kit.incluye, ["paso:ruta-evidencia-paso-2", "paso:ruta-evidencia-paso-3", "paso:ruta-evidencia-paso-4"]);
  assert.ok(CATALOGO.find((p) => p.id === "paso:ruta-claude-paso-5").requiere.includes("producto:ruta-claude-tramo-pago"));
});

test("catálogo: no inventa. Sin dato, el campo queda vacío y la pieza sale en faltantes", () => {
  const web = CATALOGO.find((p) => p.id === "camino:web");
  assert.deepEqual(web.temas, []);
  assert.ok(faltantes(web).includes("temas"));
  assert.ok(CATALOGO.every((p) => p.minutos === undefined), "ningún archivo dice cuánto toma una pieza");
});

test("catálogo: lo de la base suma proyectos guiados y sesiones publicadas, y solo pide lo publicado", async () => {
  const pedidos = [];
  const db = async (strings) => {
    const q = strings.join("?");
    pedidos.push(q);
    if (q.includes("equipo_plantillas")) return [{ slug: "base-y-contexto-claude", titulo: "Tu equipo deja de explicarle lo mismo a la IA", intro: "Intro", tareas: 6 }];
    return [{ slug: "sesion-uno", titulo: "Sesión uno", tema: "Presentar y comunicar", tipo: "premium", duracion_min: 60, grabacion: null }];
  };
  const todo = await catalogoCompleto(db);
  assert.ok(pedidos.every((q) => q.includes("where publicada")));
  const pg = todo.find((p) => p.id === "proyecto-guiado:base-y-contexto-claude");
  assert.equal(pg.acceso, "plan-teams");
  assert.deepEqual(pg.espacios, ["empresas"]);
  const s = todo.find((p) => p.id === "sesion:sesion-uno");
  assert.equal(s.acceso, "premium");
  assert.equal(s.minutos, 60);
  assert.equal(new Set(todo.map((p) => p.id)).size, todo.length);
  assert.equal(piezaDeSesion({ slug: "x", titulo: "X", tema: "Tema que no existe", tipo: "gratis", duracion_min: 30, grabacion: null }).temas.length, 0);
  assert.equal(piezaDePlantilla({ slug: "y", titulo: "Y", intro: "", tareas: 0 }).url, "/equipo");
});

test("catálogo: el conteo por tipo suma lo publicado", () => {
  const conteo = conteoPorTipo(CATALOGO);
  assert.equal(conteo.reduce((n, x) => n + x.total, 0), publicadas().length);
  assert.equal(conteo.find((x) => x.tipo === "conector").empresas, CONECTORES.length);
});

test("catálogo: la ruta y el plan de Teams leen sus listas de aquí", () => {
  assert.deepEqual(caminosDelCatalogo().map((c) => c.slug), CAMINOS_VISIBLES.map((c) => c.slug));
  assert.deepEqual(conectoresDelCatalogo().map((c) => c.clave), CONECTORES.map((c) => c.clave));
});

// ---------------------------------------------------------------------------------------------
// Mismo resultado que antes del corte (foto tomada con main 183c490)
// ---------------------------------------------------------------------------------------------

const foto = JSON.parse(readFileSync(new URL("./fixtures/plan-hoy.json", import.meta.url), "utf8"));

// La foto se volvió a tomar el 23 dic 2026, al entrar el plan de carrera a la venta: sale como paso de pago y no dentro de la guía gratis.
// Las rutas se volvieron a tomar el 24 dic 2026, cuando la ruta pasó a usar los 45 caminos. La parte de Teams no cambió.
test("ruta de personas: las mismas respuestas dan la misma ruta que antes", () => {
  const respuestas = respuestasDePrueba();
  assert.equal(respuestas.length, foto.rutas.length);
  respuestas.forEach((r, i) => {
    assert.deepEqual(JSON.parse(JSON.stringify(r)), foto.rutas[i].r);
    const ahora = fotoRuta(r);
    if (foto.rutas[i].ruta) assert.deepEqual(ahora, foto.rutas[i].ruta);
    else assert.equal(huella(ahora), foto.rutas[i].h, `respuestas ${JSON.stringify(r)}`);
  });
});

test("plan de Teams: el plan base, la limpieza y el pedido a la IA son los mismos que antes", async () => {
  assert.deepEqual(await fotoTeams(), foto.teams);
});

// ---------------------------------------------------------------------------------------------
// Corte 2. Parámetros
// ---------------------------------------------------------------------------------------------

test("parámetros: versión 2 del 19 dic 2026, todos decididos", () => {
  assert.equal(PARAMETROS.version, 2);
  assert.equal(PARAMETROS.fecha, "2026-12-19");
  const ids = LISTA_PARAMETROS.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ["P1", "P2", "P3", "P4", "P5", "P6", "P7", "P8", "P9", "P10", "P12", "T1", "T2", "T3", "T4", "T5", "T6", "T7", "R1", "R2", "R3", "R4", "R5", "R6"]) {
    const p = LISTA_PARAMETROS.find((x) => x.id === id);
    assert.equal(p?.estado, "decidido", id);
    assert.equal(p.decision.fecha, "2026-12-19", id);
  }
  // P3, P4 y P12 se decidieron el 19 dic a las 22:18 UTC con los mismos valores que la web ya usaba.
  assert.deepEqual(LISTA_PARAMETROS.filter((p) => p.estado === "pendiente").map((p) => p.id), []);
  assert.equal(PARAMETROS.personas.maxCaminos, 2);
  assert.deepEqual(PARAMETROS.personas.pasosPorSemana, { "15m": 1, "1h": 2, "2h": Infinity });
  assert.equal(PARAMETROS.personas.sugerenciasIaPorSemana, 1);
  assert.equal(PARAMETROS.personas.iaSoloConCuenta, true);
});

test("parámetros: los topes de Teams salen del archivo", () => {
  assert.equal(MAX_REGENERACIONES, PARAMETROS.teams.regeneracionesPorPlan);
  assert.equal(MAX_INICIATIVAS, PARAMETROS.teams.maxIniciativas);
  assert.equal(MAX_INICIATIVAS, 5);
});

test("parámetros: cambiar cuántos caminos lleva la ruta cambia la ruta", () => {
  const r = { temas: ["presentar", "imagenes"] };
  assert.equal(caminosDeRuta(r).length, 2);
  const uno = conCopia((p) => { p.personas.maxCaminos = 1; });
  assert.deepEqual(caminosDeRuta(r, uno), ["presentaciones"]);
  assert.deepEqual(armarRuta(r, uno).caminos.map((c) => c.slug), ["presentaciones"]);
});

test("parámetros: cambiar el ritmo cambia las semanas de la ruta", () => {
  const r = { temas: ["presentar"], ritmo: "15m" };
  const antes = armarRuta(r).semanas.length;
  const tres = conCopia((p) => { p.personas.pasosPorSemana["15m"] = 3; });
  const despues = armarRuta(r, tres).semanas.length;
  assert.ok(despues < antes, `${despues} debería ser menor que ${antes}`);
  assert.equal(armarRuta(r, tres).semanas[0].pasos.length, 3);
});

test("parámetros: el tope de iniciativas recorta lo que devuelve la IA y el plan base", () => {
  const [, c] = contextosDePrueba();
  const ini = (n) => Array.from({ length: n }, (_, i) => ({ area: "ventas", titulo: `I${i}`, tarea: "", tiempoHoy: "", como: "Así.", fase: "piloto" }));
  const v = { contexto: "Contexto.", iniciativas: ini(8), proyectos: [], conectores: [], primeraVictoria: "Una." };
  assert.equal(limpiarPlan(v, c).iniciativas.length, 5);
  const tres = conCopia((p) => { p.teams.maxIniciativas = 3; });
  assert.equal(limpiarPlan(v, c, tres).iniciativas.length, 3);
  const seis = contextosDePrueba()[2];
  assert.equal(planBase(seis).iniciativas.length, 5);
  assert.equal(planBase(seis, conCopia((p) => { p.teams.maxIniciativas = 2; })).iniciativas.length, 2);
});
