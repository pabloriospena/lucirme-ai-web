// La ruta según el perfil usa los 63 caminos y los nuevos guardan avance (24 dic 2026).
import { test } from "node:test";
import assert from "node:assert/strict";
import { pasoGratisNuevo, todosLosCaminos } from "../src/data/caminos-45.ts";
import { pasosGratis } from "../src/data/caminos.ts";
import { armarRuta, CAMINOS_POR_TEMA, caminosDeRuta, caminosDespues, IAS, PARA_TODOS, SEGMENTOS, siguientesDeRuta, TEMAS_RUTA } from "../src/data/ruta-personas.ts";

process.env.VERCEL_ENV = "production";

const slugs = () => todosLosCaminos().map((c) => c.slug);
const perfiles = () => {
  const temas = TEMAS_RUTA.map((t) => t.clave);
  const eleccion = [[], ...temas.map((t) => [t]), ...temas.flatMap((a) => temas.filter((b) => b !== a).map((b) => [a, b]))];
  return [undefined, ...SEGMENTOS.map((s) => s.clave)].flatMap((segmento) =>
    [undefined, ...IAS.map((i) => i.clave)].flatMap((ia) => eleccion.map((t) => ({ segmento, ia, temas: t }))));
};

test("son 63 y cada uno tiene tema o es para todos", () => {
  assert.equal(slugs().length, 63);
  assert.equal(TEMAS_RUTA.length, Object.keys(CAMINOS_POR_TEMA).length);
  assert.deepEqual([...new Set([...Object.values(CAMINOS_POR_TEMA).flat(), ...PARA_TODOS])].sort(), slugs().sort());
});

test("cualquier respuesta da una ruta de 1 o 2 caminos, con pasos gratis", () => {
  for (const r of perfiles()) {
    const esperada = caminosDeRuta(r);
    assert.ok(esperada.length >= 1 && esperada.length <= 2, JSON.stringify(r));
    const ruta = armarRuta(r);
    assert.deepEqual(ruta.caminos.map((c) => c.slug), esperada, JSON.stringify(r));
    assert.ok(ruta.pasos.length > 0 && ruta.pasos.every((x) => !x.paso.soloPremium && x.paso.acceso !== "de-pago"));
  }
});

test("los 63 salen en la ruta, en lo que sigue o en lo de todos", () => {
  const vistos = new Set(PARA_TODOS);
  for (const r of perfiles()) [...caminosDeRuta(r), ...siguientesDeRuta(r)].forEach((s) => vistos.add(s));
  assert.deepEqual([...vistos].sort(), slugs().sort());
});

test("quien usa Gemini o ChatGPT recibe su camino en el día a día", () => {
  assert.equal(caminosDeRuta({ temas: ["prompts"], ia: "gemini" })[0], "gemini-trabajo");
  assert.equal(caminosDeRuta({ temas: ["prompts"], ia: "chatgpt" })[0], "chatgpt-bien-usado");
  assert.equal(caminosDeRuta({ temas: ["prompts"], ia: "ninguna" })[0], "ia-con-cuidado");
});

test("siempre hay algo que sigue y nunca es el mismo camino", () => {
  for (const s of slugs()) {
    const sigue = caminosDespues(s);
    assert.ok(sigue.length && !sigue.includes(s), s);
    for (const x of sigue) assert.ok(slugs().includes(x), x);
  }
});

test("solo los pasos gratis de un camino nuevo guardan avance", () => {
  const nuevos = todosLosCaminos().slice(8);
  assert.equal(nuevos.length, 55);
  for (const c of nuevos) {
    assert.ok(c.sinBloqueo, c.slug);
    for (const p of c.pasos) assert.equal(Boolean(pasoGratisNuevo(p.slug)), pasosGratis(c).includes(p) || !p.soloPremium, p.slug);
  }
  assert.equal(pasoGratisNuevo("no-existe-paso-1"), undefined);
});

test("guardar avance acepta un paso gratis de un camino nuevo y rechaza el de Premium", async () => {
  const { contenidoValido } = await import("../src/lib/progreso-db.ts");
  const c = todosLosCaminos().find((x) => x.slug === "que-no-te-enganen");
  assert.ok(contenidoValido(c.pasos[0].slug));
  assert.equal(contenidoValido(c.pasos.find((p) => p.soloPremium).slug), undefined);
});

test("Para seguir: al terminar un camino propone el que sigue, gratis, de primero", async () => {
  const S = await import("../src/lib/sugerencias.ts");
  const cat = S.catalogoPersonas();
  const terminar = (slug, temas = []) => {
    const c = todosLosCaminos().find((x) => x.slug === slug);
    const aplicados = pasosGratis(c).map((p) => ({ slug: p.slug, at: new Date() })).reverse();
    return S.candidatasPersona({ temas, aplicados, ultimoAvance: new Date(), ahora: new Date() }, cat);
  };
  assert.equal(terminar("que-no-te-enganen")[0].pieza.id, "camino:que-sabe-la-ia-de-ti");
  const evidencia = terminar("evidencia", ["producto"]);
  assert.equal(evidencia[0].pieza.id, "camino:product-management");
  assert.ok(evidencia.some((x) => x.pieza.id === "producto:kit-evidencia"));
  const [nueva] = S.elegirNuevas(terminar("tus-cifras", ["producto"]), [], new Set(), S.SIN_MEDIDO);
  assert.equal(nueva.pieza.id, "camino:excel-con-ia");
  assert.ok(nueva.recomendada);
  // El avance de un camino nuevo sugerido cuenta sus pasos gratis.
  const av = S.avanceDe(nueva.pieza, { etapa: 0 }, S.SIN_MEDIDO);
  assert.deepEqual([av.hecho, av.total], [0, 2]);
});
