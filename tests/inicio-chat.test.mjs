import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { etiquetas, GRANDES, nodos, opcionesInicio, SALUDO_PERSONAS } from "../src/data/inicio-chat.ts";
import { ordenar, TEMAS } from "../src/lib/lucki-orden.ts";

const tarjeta = (url) => ({ titulo: "t", url, boton: "Empezar", etiqueta: "Gratis" });
const datos = (hayClase = true, toques = {}) => ({
  orden: ordenar(toques),
  tarjetas: Object.fromEntries(Object.entries(GRANDES).map(([k, g]) => [k, tarjeta(g.href)])),
  necesitas: { plata: "Algo.", excel: "Algo.", correo: "Algo.", pres: "Algo." },
  segmentos: { negocio: "Tengo mi negocio", empresa: "Trabajo en una empresa", producto: "Producto o proyectos", buscando: "Estoy buscando trabajo o estudiando" },
  hayClase,
});

// Página de Astro que responde una dirección interna, sin la parte de ?consulta ni #ancla.
const existePagina = (href) => {
  const ruta = href.split(/[?#]/)[0].replace(/\/$/, "") || "/index";
  const base = `src/pages${ruta}`;
  return existsSync(`${base}.astro`) || existsSync(`${base}/index.astro`);
};

test("cada botón del chat tiene su texto y su respuesta", () => {
  const N = nodos(datos());
  const L = etiquetas(datos());
  for (const o of opcionesInicio(ordenar({}), true)) assert.ok(N[o], o);
  for (const [clave, nodo] of Object.entries(N)) {
    assert.ok(L[clave], `falta el texto de ${clave}`);
    assert.ok(nodo.opciones.length > 0, `${clave} se queda sin botones`);
    for (const o of nodo.opciones) assert.ok(N[o], `${clave} ofrece ${o}, que no tiene respuesta`);
  }
});

test("cada respuesta tiene como máximo dos mensajes de texto, como pide la propuesta", () => {
  for (const [clave, nodo] of Object.entries(nodos(datos()))) {
    const textos = nodo.mensajes.filter((m) => m.texto !== undefined).length;
    assert.ok(textos <= 2, `${clave} tiene ${textos} mensajes`);
  }
});

test("los enlaces del chat llevan a páginas que existen", () => {
  for (const nodo of Object.values(nodos(datos()))) {
    for (const m of nodo.mensajes) if (m.tarjeta === "enlace") assert.ok(existePagina(m.href), m.href);
  }
});

test("cada opción grande abre una sola tarjeta y, sin JavaScript, una página que existe", () => {
  const N = nodos(datos());
  for (const [clave, g] of Object.entries(GRANDES)) {
    assert.equal(N[clave].mensajes.filter((m) => m.tarjeta === "guia").length, 1, clave);
    assert.ok(g.href.startsWith("/camino/") || existePagina(g.href), g.href);
  }
});

test("las opciones se ordenan por toques y solo la primera sin empate es lo más visto", () => {
  assert.deepEqual(ordenar({}), { orden: [...TEMAS] });
  assert.equal(ordenar({ excel: 2, carrera: 2 }).masVisto, undefined);
  const o = ordenar({ carrera: 3, excel: 1 });
  assert.deepEqual(o.orden.slice(0, 3), ["carrera", "excel", "plata"]);
  assert.equal(o.masVisto, "carrera");
  const L = opcionesInicio(o, false);
  assert.deepEqual(L.slice(0, 5), ["carrera", "excel", "plata", "correo", "otras"]);
  const N = nodos(datos(true, { carrera: 3 }));
  assert.match(N.carrera.mensajes[0].texto, /lo más visto/);
  assert.doesNotMatch(N.excel.mensajes[0].texto, /lo más visto/);
  assert.deepEqual([...L.slice(0, 4), ...N.otras.opciones.slice(0, 4)].sort(), [...TEMAS].sort());
});

test("No sé por dónde empezar y Cómo funciona responden distinto", () => {
  const N = nodos(datos());
  assert.notEqual(N.resolver.mensajes[0].texto, N.como.mensajes[0].texto);
});

test("Otra cosa lleva a /empezar con la respuesta de la pregunta 1", () => {
  const N = nodos(datos());
  for (const s of ["negocio", "empresa", "producto", "buscando"]) {
    const enlace = N[s].mensajes.find((m) => m.tarjeta === "enlace");
    assert.equal(enlace.href, `/empezar?s=${s}`);
  }
});

test("Es para mi equipo pasa a la conversación de empresas", () => {
  const N = nodos(datos());
  assert.equal(N.equipo.publico, "empresas");
  for (const o of N.equipo.opciones) assert.equal(N[o].publico, "empresas");
});

test("la rama de sesiones dice si hay clase abierta", () => {
  assert.match(nodos(datos(true)).sesiones.mensajes[0].texto, /próxima sesión gratis/);
  assert.match(nodos(datos(false)).sesiones.mensajes[0].texto, /Todavía no hay fecha/);
});

test("Lucki dice que es una IA en el saludo", () => {
  assert.match(SALUDO_PERSONAS[0], /asistente con IA/);
});

test("los textos no llevan dos puntos, comillas, paréntesis ni guiones largos", () => {
  const N = nodos(datos());
  const textos = [...SALUDO_PERSONAS, ...Object.values(etiquetas(datos())), ...Object.values(N).flatMap((n) => n.mensajes.map((m) => m.texto ?? m.boton ?? ""))];
  for (const t of textos) assert.doesNotMatch(t, /[:"“”()—]/, t);
});
