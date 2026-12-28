// Lo que leen los buscadores: el mapa del sitio, llms.txt y el aviso IndexNow.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { CAMINOS_NUEVOS_PUBLICADOS } from "../src/data/caminos-nuevos.ts";
import { pideCuenta } from "../src/lib/registro-paso.ts";
import { PAGINAS, SITE } from "../scripts/sitemap-paginas.mjs";
import { conCaminos } from "../scripts/llms-caminos.mjs";
import { CLAVE, cambiadas, entradas } from "../scripts/indexnow.mjs";

const mapa = entradas(readFileSync("public/sitemap.xml", "utf8"));
const llms = readFileSync("public/llms.txt", "utf8");

test("el mapa del sitio no lleva páginas que piden cuenta", () => {
  for (const url of mapa.keys()) assert.equal(pideCuenta(new URL(url).pathname), false, url);
});

test("cada camino nuevo publicado está con su paso 1, y en llms.txt", () => {
  for (const slug of CAMINOS_NUEVOS_PUBLICADOS) {
    assert.ok(mapa.has(`${SITE}/camino/${slug}`), slug);
    assert.ok(mapa.has(`${SITE}/camino/${slug}/paso-1`), `${slug} paso 1`);
    assert.ok(llms.includes(`(${SITE}/camino/${slug})`), slug);
  }
});

test("el mapa y llms.txt están al día (npm run sitemap)", () => {
  for (const [ruta] of PAGINAS) assert.ok(mapa.has(SITE + ruta), ruta);
  assert.equal(llms, conCaminos(llms));
});

test("la clave de IndexNow está publicada y coincide", () => {
  assert.ok(existsSync(`public/${CLAVE}.txt`));
  assert.equal(readFileSync(`public/${CLAVE}.txt`, "utf8"), CLAVE);
});

test("IndexNow manda lo nuevo, lo quitado, lo cambiado y lo de archivos tocados", () => {
  const u = (r) => SITE + r;
  const antes = new Map([[u("/a"), "1"], [u("/b"), "1"], [u("/c"), "1"], [u("/e"), "1"]]);
  const ahora = new Map([[u("/a"), "1"], [u("/b"), "2"], [u("/d"), "1"], [u("/e"), "1"]]);
  assert.deepEqual(cambiadas(antes, ahora, ["e.astro"], [["/a", "a.astro"], ["/e", "e.astro"]]), [u("/b"), u("/c"), u("/d"), u("/e")]);
});
