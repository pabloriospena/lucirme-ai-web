// Genera public/sitemap.xml con las páginas públicas e indexables.
// lastmod sale de la fecha del último commit que tocó el archivo de la página.
// Uso: npm run sitemap  (necesita el historial completo de git)
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { publicados } from "../src/data/biblioteca.js";
import { CAMINOS_NUEVOS_PUBLICADOS } from "../src/data/caminos-nuevos.ts";

const SITE = "https://lucirme.com";

// [ruta pública, archivo fuente]. No incluir páginas que redirijan, tengan noindex o sean privadas.
const PAGES = [
  ["/", "src/pages/index.astro"],
  ["/empresas", "src/pages/empresas.astro"],
  ["/profesionales", "src/pages/profesionales.astro"],
  ["/sobre-pablo", "src/pages/sobre-pablo.astro"],
  ["/recursos", "src/pages/recursos.astro"],
  ["/recursos/atajos-ia", "src/pages/recursos/atajos-ia.astro"],
  ["/recursos/atajos-visuales", "src/pages/atajos-visuales.astro"],
  ["/clases", "src/pages/clases.astro"],
  // Los caminos con página propia. Product Management vive en /ruta-product.
  ["/camino/presentaciones", "src/data/caminos.ts"],
  ["/camino/informacion-y-sintesis", "src/data/caminos.ts"],
  ["/camino/carrera-profesional", "src/data/caminos.ts"],
  ["/camino/imagenes-y-videos", "src/data/caminos.ts"],
  ["/ruta-web", "src/pages/ruta-web/index.astro"],
  ["/ruta-web/paso-1", "src/data/web-camino.ts"],
  ["/ruta-web/paso-2", "src/data/web-camino.ts"],
  ["/ruta-web/paso-3", "src/data/web-camino.ts"],
  ["/ruta-web/paso-4", "src/data/web-camino.ts"],
  ["/ruta-web/paso-5", "src/data/web-camino.ts"],
  ["/ruta-web/paso-6", "src/data/web-camino.ts"],
  ["/ruta-web/paso-7", "src/data/web-camino.ts"],
  ["/ruta-web/paso-8", "src/data/web-camino.ts"],
  ["/recursos/primer-conector", "src/data/guias-camino.ts"],
  ["/recursos/grabar-entrevistas", "src/data/guias-camino.ts"],
  ["/recursos/voz-con-ia", "src/data/guias-camino.ts"],
  ["/recursos/leer-planos", "src/data/guia-planos.ts"],
  ["/recursos/leer-pdfs", "src/data/guia-pdfs.ts"],
  ["/recursos/capacitar-talentos", "src/data/guia-talentos.ts"],
  ["/recursos/asistente-telegram", "src/pages/recursos/asistente-telegram.astro"],
  ...CAMINOS_NUEVOS_PUBLICADOS.map((slug) => [`/camino/${slug}`, "src/data/caminos-nuevos.ts"]),
  ["/ruta-claude", "src/pages/ruta-claude/index.astro"],
  ["/ruta-claude/paso-0", "src/pages/ruta-claude/paso-0.astro"],
  ["/ruta-claude/paso-1", "src/pages/ruta-claude/paso-1.astro"],
  ["/ruta-claude/paso-2", "src/pages/ruta-claude/paso-2.astro"],
  ["/ruta-claude/paso-3", "src/pages/ruta-claude/paso-3.astro"],
  ["/ruta-claude/paso-4", "src/pages/ruta-claude/paso-4.astro"],
  ["/ruta-claude/paso-5", "src/pages/ruta-claude/paso-5.astro"],
  ["/ruta-claude/paso-6", "src/pages/ruta-claude/paso-6.astro"],
  ["/ruta-claude/paso-7", "src/pages/ruta-claude/paso-7.astro"],
  ["/ruta-claude/kit", "src/pages/ruta-claude/kit.astro"],
  ["/ruta-claude/conectores", "src/pages/ruta-claude/conectores.astro"],
  ["/ruta-claude/prompt", "src/pages/ruta-claude/prompt.astro"],
  ["/ruta-claude/ejemplos", "src/pages/ruta-claude/ejemplos/index.astro"],
  ["/ruta-claude/ejemplos/emprendedor", "src/pages/ruta-claude/ejemplos/emprendedor.astro"],
  ["/ruta-claude/ejemplos/empleado", "src/pages/ruta-claude/ejemplos/empleado.astro"],
  ["/ruta-claude/ejemplos/portafolio", "src/pages/ruta-claude/ejemplos/portafolio.astro"],
  ["/ruta-evidencia", "src/pages/ruta-evidencia/index.astro"],
  ["/ruta-evidencia/paso-0", "src/pages/ruta-evidencia/paso-0.astro"],
  ["/ruta-evidencia/paso-1", "src/pages/ruta-evidencia/paso-1.astro"],
  ["/ruta-evidencia/paso-2", "src/pages/ruta-evidencia/paso-2.astro"],
  ["/ruta-evidencia/paso-3", "src/pages/ruta-evidencia/paso-3.astro"],
  ["/ruta-evidencia/paso-4", "src/pages/ruta-evidencia/paso-4.astro"],
  ["/ruta-evidencia/kit", "src/pages/ruta-evidencia/kit.astro"],
  ["/ruta-product", "src/pages/ruta-product/index.astro"],
  ["/ruta-product/paso-0", "src/pages/ruta-product/paso-0.astro"],
  ["/ruta-product/paso-0/intro", "src/pages/ruta-product/paso-0/intro.astro"],
  ["/ruta-product/paso-0/notion-jira", "src/pages/ruta-product/paso-0/notion-jira.astro"],
  ["/ruta-product/paso-0/posthog-claude", "src/pages/ruta-product/paso-0/posthog-claude.astro"],
  ["/ruta-product/paso-0/plantilla-conexion", "src/pages/ruta-product/paso-0/plantilla-conexion.astro"],
  ["/ruta-product/paso-1", "src/pages/ruta-product/paso-1.astro"],
  ["/ruta-product/paso-1/ejemplo-discovery", "src/pages/ruta-product/paso-1/ejemplo-discovery.astro"],
  ["/ruta-product/paso-2", "src/pages/ruta-product/paso-2.astro"],
  ["/ruta-product/paso-3", "src/pages/ruta-product/paso-3.astro"],
  ["/ruta-product/paso-3/guia-lanzamiento", "src/pages/ruta-product/paso-3/guia-lanzamiento.astro"],
  ["/ruta-product/paso-4", "src/pages/ruta-product/paso-4.astro"],
  ["/ruta-product/paso-4/guia-adopcion", "src/pages/ruta-product/paso-4/guia-adopcion.astro"],
  ["/recursos/prompteador", "src/pages/recursos/prompteador.astro"],
  ["/recursos/backlog-detox", "src/pages/recursos/backlog-detox.astro"],
  ["/recursos/shapeup-builder", "src/pages/recursos/shapeup-builder.astro"],
  ["/recursos/guia-notebooklm", "src/pages/recursos/guia-notebooklm.astro"],
  ["/recursos/guia-deepresearch", "src/pages/recursos/guia-deepresearch.astro"],
  ["/recursos/reunion-claridad", "src/pages/recursos/reunion-claridad.astro"],
  ["/recursos/checklistpm-vol1", "src/pages/recursos/checklistpm-vol1.astro"],
  ["/recursos/ebook-pm", "src/pages/recursos/ebook-pm.astro"],
  ["/recursos/cv-con-ia", "src/pages/recursos/cv-con-ia.astro"],
  ["/recursos/crear-imagenes-ia", "src/pages/recursos/crear-imagenes-ia.astro"],
  ["/recursos/roadmap-builder", "src/pages/recursos/roadmap-builder.astro"],
  ["/recursos/ideador-producto", "src/pages/recursos/ideador-producto.astro"],
];

const lastmod = (file) => {
  const out = execFileSync("git", ["log", "-1", "--format=%cs", "--", file], { encoding: "utf8" }).trim();
  if (!out) throw new Error(`Sin historial de git para ${file}`);
  return out;
};

const entries = PAGES.map(([path, file]) => ({ path, date: lastmod(file) }));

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
