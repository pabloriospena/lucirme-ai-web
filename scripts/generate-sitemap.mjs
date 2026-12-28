// Genera public/sitemap.xml con las páginas públicas e indexables y pone al día los caminos de public/llms.txt.
// lastmod sale de la fecha del último commit que tocó el archivo de la página.
// Uso: npm run sitemap  (necesita el historial completo de git)
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { publicados } from "../src/data/biblioteca.js";
import { PAGINAS, SITE } from "./sitemap-paginas.mjs";
import { conCaminos } from "./llms-caminos.mjs";

const lastmod = (file) => {
  const out = execFileSync("git", ["log", "-1", "--format=%cs", "--", file], { encoding: "utf8" }).trim();
  if (!out) throw new Error(`Sin historial de git para ${file}`);
  return out;
};

const entries = PAGINAS.map(([path, file]) => ({ path, date: lastmod(file) }));

// Biblioteca: solo artículos publicados (borrador en false). lastmod es la fecha real de actualización.
const articulos = publicados();
if (articulos.length > 0) {
  const ultima = articulos.map((a) => a.actualizado || a.publicado).sort().at(-1);
  entries.push({ path: "/biblioteca", date: ultima });
  for (const a of articulos) {
    entries.push({ path: `/biblioteca/${a.slug}`, date: a.actualizado || a.publicado });
  }
}

const urls = entries.map(({ path, date }) => `  <url>
    <loc>${SITE}${path}</loc>
    <lastmod>${date}</lastmod>
  </url>`).join("\n");

writeFileSync(
  "public/sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`,
);
console.log(`sitemap.xml generado con ${entries.length} URLs`);

writeFileSync("public/llms.txt", conCaminos(readFileSync("public/llms.txt", "utf8")));
console.log("llms.txt: caminos al día");
