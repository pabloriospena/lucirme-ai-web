// Avisa a Bing y a los demás buscadores con IndexNow qué direcciones cambiaron. Lo corre
// .github/workflows/indexnow.yml después de cada publicación en producción.
// Sin --enviar solo muestra lo que mandaría.
//   node scripts/indexnow.mjs --desde HEAD^1 --enviar   lo que cambió desde ese commit
//   node scripts/indexnow.mjs --todo --enviar           todo el mapa del sitio
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { PAGINAS, SITE } from "./sitemap-paginas.mjs";

// La clave es pública por diseño: el buscador la lee en SITE/CLAVE.txt para saber que el aviso es del dueño.
export const CLAVE = "ff7438770c2354b85bc0c1b46b890ba0";

export const entradas = (xml) =>
  new Map([...xml.matchAll(/<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g)].map((m) => [m[1], m[2]]));

/** Las direcciones nuevas, quitadas o con otra fecha, y las de páginas cuyo archivo cambió. */
export const cambiadas = (antes, ahora, archivos, paginas = PAGINAS) => {
  const urls = new Set();
  for (const [url, fecha] of ahora) if (antes.get(url) !== fecha) urls.add(url);
  for (const url of antes.keys()) if (!ahora.has(url)) urls.add(url);
  for (const [ruta, archivo] of paginas) {
    const url = SITE + ruta;
    if (archivos.includes(archivo) && ahora.has(url)) urls.add(url);
  }
  return [...urls].sort();
};

const git = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });

const principal = async (args) => {
  const enviar = args.includes("--enviar");
  const desde = args.includes("--desde") ? args[args.indexOf("--desde") + 1] : undefined;
  const ahora = entradas(readFileSync("public/sitemap.xml", "utf8"));
  // Si el commit anterior todavía no tenía la clave, es el primer aviso y va todo.
  let todo = args.includes("--todo");
  if (!todo) {
    if (!desde) throw new Error("Falta --desde <commit> o --todo");
    git("rev-parse", "--verify", desde);
    try { git("cat-file", "-e", `${desde}:public/${CLAVE}.txt`); } catch { todo = true; }
  }
  const urls = todo
    ? [...ahora.keys()]
    : cambiadas(entradas(git("show", `${desde}:public/sitemap.xml`)), ahora, git("diff", "--name-only", desde, "HEAD").split("\n"));
  console.log(`IndexNow: ${urls.length} direcciones`);
  if (!urls.length) return;
  if (!enviar) return console.log(urls.join("\n"));
  const prueba = await fetch(`${SITE}/${CLAVE}.txt`);
  if (!prueba.ok || (await prueba.text()).trim() !== CLAVE) throw new Error(`La clave no está publicada en ${SITE} (${prueba.status})`);
  const respuesta = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: new URL(SITE).host, key: CLAVE, keyLocation: `${SITE}/${CLAVE}.txt`, urlList: urls }),
  });
  if (respuesta.status !== 200 && respuesta.status !== 202) throw new Error(`IndexNow respondió ${respuesta.status}: ${await respuesta.text()}`);
  console.log(`IndexNow respondió ${respuesta.status}`);
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await principal(process.argv.slice(2));
