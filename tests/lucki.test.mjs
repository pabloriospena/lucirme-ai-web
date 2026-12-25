// Lucki como guía: que conozca lo publicado, separe gratis y Premium, hable de los productos y no enlace a páginas rotas.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { catalogoLucki, necesitasDe, pasoDeCamino } from "../src/lib/lucki-catalogo.ts";
import {
  catalogoParaModelo, esPreguntaDeLaboratorios, leerRespuestaModelo, limpiarTema, respuestaLaboratorios, tarjetaDe, yaPregunto,
} from "../src/lib/lucki.ts";
import { esConsultaB2B } from "../src/lib/chat-buscar.js";
import { construirTrozos } from "../src/lib/chat-indice.ts";
import { CAMINOS_VISIBLES } from "../src/data/caminos-con-ejemplos.ts";
import { CAMINOS_NUEVOS_PUBLICADOS } from "../src/data/caminos-nuevos.ts";
import { CAMINOS_CON_LAB } from "../src/data/labs-camino.ts";
import { LABS_PUBLICADOS } from "../src/data/laboratorios.ts";

const PAGINAS = path.resolve(import.meta.dirname, "../src/pages");
const catalogo = catalogoLucki();
const ids = new Set(catalogo.map((e) => e.id));

// Busca el archivo que atiende una dirección, con sus carpetas y nombres variables.
const archivoDe = (url) => {
  const partes = url.split(/[?#]/)[0].split("/").filter(Boolean);
  const buscar = (dir, resto) => {
    if (!resto.length) return [path.join(dir, "index.astro")].find(existsSync);
    const [p, ...sigue] = resto;
    if (!sigue.length && existsSync(path.join(dir, `${p}.astro`))) return path.join(dir, `${p}.astro`);
    if (existsSync(path.join(dir, p))) {
      const hallado = buscar(path.join(dir, p), sigue);
      if (hallado) return hallado;
    }
    for (const n of readdirSync(dir).filter((x) => x.startsWith("["))) {
      const ruta = path.join(dir, n);
      if (!sigue.length && n.endsWith(".astro")) return ruta;
      if (statSync(ruta).isDirectory()) {
        const hallado = buscar(ruta, sigue);
        if (hallado) return hallado;
      }
    }
    return undefined;
  };
  return buscar(PAGINAS, partes);
};
// Comparopóliza es otro proyecto y llega por vercel.json.
const abre = (url) => {
  if (url === "/comparopoliza") return true;
  const f = archivoDe(url);
  return Boolean(f) && !/VERCEL_ENV === "production"\) return new Response\(null, \{ status: 404/.test(readFileSync(f, "utf8"));
};

test("conoce todos los caminos publicados, sus laboratorios y los que funcionan en la web", () => {
  for (const c of CAMINOS_VISIBLES) assert.ok(ids.has(`camino:${c.slug}`), c.slug);
  for (const s of CAMINOS_NUEVOS_PUBLICADOS) assert.ok(ids.has(`camino:${s}`), s);
  for (const s of CAMINOS_CON_LAB) assert.ok(ids.has(`lab:${s}`), s);
  for (const s of LABS_PUBLICADOS) assert.ok(ids.has(`herramienta:${s}`), s);
});

test("conoce cada producto que funciona solo", () => {
  const urls = new Set(catalogo.map((e) => e.url));
  const productos = readdirSync(PAGINAS).filter((n) => existsSync(path.join(PAGINAS, n, "crear.astro")));
  assert.ok(productos.length >= 3);
  for (const n of productos) assert.ok(urls.has(`/${n}`), n);
  assert.ok(urls.has("/comparopoliza"));
});

test("ninguna dirección que ofrece lleva a una página que no existe", () => {
  const urls = catalogo.flatMap((e) => [e.url, e.antes?.url]).filter(Boolean);
  assert.deepEqual([...new Set(urls)].filter((u) => !abre(u)), []);
});

test("el índice de contenido tampoco, ni siquiera con ruta-web", () => {
  const paginas = {};
  const recorrer = (dir) => {
    for (const n of readdirSync(dir)) {
      const f = path.join(dir, n);
      if (statSync(f).isDirectory()) recorrer(f);
      else if (/^(recursos\/|ruta-)/.test(path.relative(PAGINAS, f)) && n.endsWith(".astro") && !n.startsWith("_"))
        paginas[`../pages/${path.relative(PAGINAS, f)}`] = readFileSync(f, "utf8");
    }
  };
  recorrer(PAGINAS);
  assert.ok(paginas["../pages/ruta-web/[paso].astro"]);
  const urls = [...new Set(construirTrozos(paginas).map((t) => t.url))];
  assert.deepEqual(urls.filter((u) => u.includes("[") || !abre(u)), []);
});

test("las preguntas sobre los productos no se toman como preguntas de clientes", () => {
  for (const q of [
    "¿Tienen un comparador de cotizaciones de proveedores?",
    "Quiero hacer una propuesta para un cliente",
    "¿Hasta cuándo puedo avisar en mi contrato de arriendo?",
    "Decidir con lo que dicen tus clientes",
  ]) assert.equal(esConsultaB2B(q), false, q);
  for (const q of ["¿Quiénes son tus clientes?", "Muéstrame casos de clientes", "¿Con qué empresas han trabajado?", "Las propuestas que has enviado"])
    assert.equal(esConsultaB2B(q), true, q);
});

test("la pregunta de la plata del negocio encuentra el camino de ingresos y egresos", () => {
  const texto = catalogoParaModelo(catalogo, "¿Cómo sé cuándo entra y sale la plata en mi negocio?");
  assert.match(texto.split("DETALLE DE LO MÁS CERCANO")[1], /camino:ingresos-y-egresos \|/);
  const comparar = catalogoParaModelo(catalogo, "comparador de cotizaciones de proveedores");
  assert.match(comparar, /producto:comparador \| .*40\.000 COP/);
});

test("al preguntar por los laboratorios separa los que tienen parte gratis de los de Premium", () => {
  assert.equal(esPreguntaDeLaboratorios("¿Qué laboratorios tienen?"), true);
  assert.equal(esPreguntaDeLaboratorios("¿Hay un laboratorio de presentaciones?"), false);
  const r = respuestaLaboratorios(catalogo);
  assert.match(r, /Con parte gratis hay 7/);
  assert.match(r, /De Premium hay 46/);
  assert.match(r, /\?$/);
});

test("lo de Premium lleva primero a la parte gratis", () => {
  const t = tarjetaDe(catalogo.find((e) => e.id === "lab:ingresos-y-egresos"));
  assert.match(t.url, /^\/camino\/ingresos-y-egresos/);
  assert.equal(t.segundo.url, "/laboratorios/camino/ingresos-y-egresos");
});

test("el botón solo sale con algo que está en el catálogo", () => {
  const bien = leerRespuestaModelo('{"respuesta":"Empieza aquí.","recomendacion":"producto:comparador","tema_sin_respuesta":null}', catalogo);
  assert.equal(bien.recomendacion.url, "/comparador-proveedores");
  assert.equal(leerRespuestaModelo('{"respuesta":"x","recomendacion":"camino:no-existe"}', catalogo).recomendacion, undefined);
  assert.equal(leerRespuestaModelo("Texto sin formato.", catalogo).respuesta, "Texto sin formato.");
  assert.equal(leerRespuestaModelo('{"respuesta":"a med', catalogo).respuesta, "");
});

test("lo que no supo responder se guarda sin datos personales", () => {
  const t = limpiarTema("Nómina de ana@correo.com 3001234567 en www.x.com");
  assert.equal(t, "nómina de en");
  assert.equal(limpiarTema(null), "");
  assert.equal(limpiarTema("12345"), "");
});

test("después de preguntar una vez, le toca recomendar", () => {
  assert.equal(yaPregunto([{ role: "assistant", content: "¿En qué trabajas?" }]), true);
  assert.equal(yaPregunto([{ role: "assistant", content: "Empieza aquí." }]), false);
});

test("la tarjeta de un camino cuenta sus pasos gratis y los de Premium", () => {
  const t = tarjetaDe(catalogo.find((e) => e.id === "camino:ingresos-y-egresos"));
  assert.deepEqual(t.avance, { total: 4, gratis: 2, hechos: 0, texto: "4 pasos, 2 gratis y 2 en Premium" });
  assert.equal(t.insignia, "Parte en Premium");
  assert.equal(tarjetaDe(catalogo.find((e) => e.id === "camino:presentaciones")).insignia, "Parte de pago");
  for (const e of catalogo) assert.doesNotMatch(JSON.stringify(tarjetaDe(e).avance ?? ""), /minuto/, e.id);
});

test("desde un paso sabe cuál es, qué se necesita y cuál sigue", () => {
  const p = pasoDeCamino("/camino/ingresos-y-egresos/paso-2/");
  assert.equal(p.numero, 2);
  assert.equal(p.actual.avance.texto, "Vas en el paso 2 de 4");
  assert.equal(p.sigue.etiqueta, "Premium");
  assert.equal(p.sigue.boton, "Ir al paso 3");
  assert.ok(p.necesitas);
  assert.equal(pasoDeCamino("/ruta-claude/paso-0").numero, 0);
  assert.equal(pasoDeCamino("/no-existe"), undefined);
  for (const s of ["ingresos-y-egresos", "excel-con-ia", "correo-y-agenda", "presentaciones"]) assert.ok(necesitasDe(s), s);
});
