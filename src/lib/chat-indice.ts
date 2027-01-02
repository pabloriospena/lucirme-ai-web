// Índice del chatbot de contenido de lucirme.com.
//
// Se arma al desplegar: Vite empaqueta el texto de las páginas permitidas dentro de la función del servidor.
// Cuando subes un paso a paso, un prompt o un recurso nuevo y Vercel despliega, el chatbot ya lo conoce.
//
// Qué entra (lista de permitidos, no de bloqueados, así lo nuevo de B2B no entra por accidente):
//   - Metadatos de TODOS los recursos de recursos.ts (título, descripción, enlace, tipo de acceso).
//   - Texto completo de las páginas de recursos GRATIS y de las rutas (Ruta Claude, Evidencia, Product).
//   - Prompts de prompts.ts y artículos publicados de la biblioteca.
//   - Caminos paso a paso de caminos.ts (título, trayecto, enfoque y pasos con su acceso, sin precios).
// Qué NO entra: clientes y empresas (B2B), propuestas, presentaciones de clientes, formularios,
// Estud-IA, kits y guías que piden correo o son de pago (solo su título, descripción y enlace).
// Los patrones de páginas permitidas están en chat-paginas.ts. scripts/verificar-chat.mjs falla el build si algo B2B se cuela.
import { RECURSOS } from "../data/recursos.ts";
import { PROMPTS } from "../data/prompts.ts";
import { CAMINOS, urlCamino } from "../data/caminos.ts";
import { publicados, ARTICULOS } from "../data/biblioteca.js";
import { textoDeAstro, trocear } from "./chat-buscar.js";

const ETIQUETA_ACCESO: Record<string, string> = {
  gratis: "gratis",
  "gratis-correo": "gratis, se abre con tu correo",
  "de-pago": "de pago",
  "o-con-invitaciones": "de pago o con Luquitas",
};

export interface Trozo { id: string; titulo: string; url: string; texto: string; tipo: string }

export function construirTrozos(PAGINAS: Record<string, string>): Trozo[] {
  const trozos: Trozo[] = [];
  const gratis = new Set(RECURSOS.filter((r) => r.acceso === "gratis").map((r) => r.url));

  for (const r of RECURSOS) {
    trozos.push({
      id: `recurso:${r.slug}`,
      titulo: r.titulo,
      url: r.url,
      tipo: r.formato,
      texto: `${r.titulo}. ${r.descripcion} Tipo: ${r.formato}. Tema: ${r.tema}. Acceso: ${ETIQUETA_ACCESO[r.acceso ?? "gratis"]}.`,
    });
  }

  for (const [ruta, raw] of Object.entries(PAGINAS)) {
    const m = ruta.match(/pages\/(.+)\.astro$/);
    if (!m) continue;
    const slugRuta = m[1].replace(/\/index$/, "");
    // Una página con nombre variable, como ruta-web/[paso], no es una dirección que se pueda abrir.
    if (slugRuta.includes("[")) continue;
    const url = "/" + slugRuta;
    const raiz = "/" + slugRuta.split("/")[0];
    const esRuta = slugRuta.startsWith("ruta-");
    // Páginas de recursos: solo si el recurso es gratis. Rutas: son el paso a paso abierto.
    if (!esRuta && !gratis.has(url)) continue;
    // Páginas que piden correo o compra para abrirse: el chatbot no lee su texto.
    if (/acceso-ruta|unlock-recurso|unlock-guia|MuroCorreo|PlantillaGuiaPago/.test(raw)) continue;
    const titulo = RECURSOS.find((r) => r.url === url)?.titulo ?? RECURSOS.find((r) => r.url === raiz)?.titulo ?? slugRuta;
    trocear(textoDeAstro(raw)).forEach((texto, i) => {
      if (texto.length < 40) return;
      trozos.push({ id: `pagina:${slugRuta}:${i}`, titulo, url, texto, tipo: esRuta ? "Paso a paso" : "Guía" });
    });
  }

  for (const p of PROMPTS) {
    trozos.push({ id: `prompt:${p.slug}`, titulo: `Prompt: ${p.titulo}`, url: `/recursos/prompts`, tipo: "Prompt", texto: `${p.titulo}. ${p.descripcion} Tema: ${p.tema}. Texto del prompt: ${p.texto}` });
  }

  // Caminos paso a paso (/camino/[slug]). Su texto vive en caminos.ts y no en la página, así que se indexa desde los datos.
  // Va título, trayecto, enfoque y cada paso con su tipo y acceso. Sin precios: esos viven solo en Reglas.
  for (const c of CAMINOS) {
    const pasos = c.pasos.map((p, i) => `Paso ${i + 1}. ${p.titulo}. ${p.tipo}, ${ETIQUETA_ACCESO[p.acceso] ?? "ver acceso en el paso"}. ${p.descripcion}`).join("\n");
    trocear(`${c.titulo}, camino paso a paso. ${c.trayecto}. ${c.enfoque}\n${pasos}`).forEach((texto, i) =>
      trozos.push({ id: `camino:${c.slug}:${i}`, titulo: `Camino: ${c.titulo}`, url: urlCamino(c), tipo: "Camino", texto })
    );
  }

  const arts = typeof publicados === "function" ? publicados() : ARTICULOS.filter((a: any) => !a.borrador);
  for (const a of arts as any[]) {
    const cuerpo = (a.secciones ?? []).map((s: any) => `${s.titulo}. ${(s.parrafos ?? []).join(" ")}`).join("\n");
    trocear(`${a.titulo}. ${a.descripcion}\n${cuerpo}`).forEach((texto, i) =>
      trozos.push({ id: `biblioteca:${a.slug}:${i}`, titulo: a.titulo, url: `/biblioteca/${a.slug}`, tipo: "Artículo", texto })
    );
  }
  return trozos;
}
