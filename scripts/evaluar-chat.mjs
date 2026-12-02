// Evalúa la BÚSQUEDA del chatbot (no la respuesta del modelo): 20 preguntas con la página que debería aparecer.
// Uso: npm run chat:evaluar
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { construirTrozos } from "../src/lib/chat-indice.ts";
import { crearIndice, buscar, esConsultaB2B } from "../src/lib/chat-buscar.js";

const RAIZ = path.resolve(import.meta.dirname, "..");
const PAG = path.join(RAIZ, "src/pages");
const fuente = readFileSync(path.join(RAIZ, "src/lib/chat-paginas.ts"), "utf8");
const patrones = [...fuente.match(/import\.meta\.glob\(\s*\[([\s\S]*?)\]/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
const pos = patrones.filter((p) => !p.startsWith("!")), neg = patrones.filter((p) => p.startsWith("!")).map((p) => p.slice(1));
const lista = (d) => readdirSync(d).flatMap((n) => { const f = path.join(d, n); return statSync(f).isDirectory() ? lista(f) : [f]; });
const paginas = {};
for (const f of lista(PAG).filter((f) => f.endsWith(".astro"))) {
  const r = "../pages/" + path.relative(PAG, f).split(path.sep).join("/");
  if (pos.some((p) => path.posix.matchesGlob(r, p)) && !neg.some((p) => path.posix.matchesGlob(r, p))) paginas[r] = readFileSync(f, "utf8");
}
const trozos = construirTrozos(paginas);
const indice = crearIndice(trozos);
console.log(`Índice: ${trozos.length} fragmentos de ${new Set(trozos.map((t) => t.url)).size} páginas.\n`);

// [pregunta, parte de la URL esperada entre los 5 primeros resultados]
const DENTRO = [
  ["¿Cómo hago una presentación con IA en poco tiempo?", "presentaciones-con-ia"],
  ["¿Qué es la Ruta Claude y cuántos pasos tiene?", "ruta-claude"],
  ["¿Cómo convierto entrevistas de usuario en una decisión de producto?", "ruta-evidencia"],
  ["Dame un prompt para reescribir un correo difícil", "recursos/prompts"],
  ["¿Hay un prompt para adaptar mi hoja de vida a una vacante?", "recursos/prompts"],
  ["Quiero practicar una entrevista de trabajo con IA", "recursos/prompts"],
  ["¿Cómo priorizo un backlog con IA?", "recursos/prompts"],
  ["¿Tienen una guía de NotebookLM?", "guia-notebooklm"],
  ["¿Qué es el Deep Research y tienen una guía?", "guia-deepresearch"],
  ["¿Dónde encuentro el Prompteador?", "prompteador"],
  ["¿Cómo puedo crear una imagen con IA por primera vez?", "crear-imagenes-ia"],
  ["¿Qué es Backlog Detox?", "backlog-detox"],
  ["¿Cómo paso de una reunión a decisiones claras?", "reunion-claridad"],
  ["¿Qué es el constructor de pitches ShapeUp?", "shapeup-builder"],
  ["¿Hay un ebook de Product Management?", "ebook-pm"],
  ["¿Cómo estudio un tema desde cero con IA?", "recursos/prompts"],
];
const FUERA = ["¿Cuál es la capital de Francia?", "¿Cómo cocino arroz con coco?", "¿Quién ganó el mundial de 2018?", "¿Cómo se arregla una llanta pinchada?", "Recomiéndame una película de terror"];
const B2B = ["¿Quiénes son tus clientes?", "Quiero ver la propuesta que le hiciste a una empresa", "Muéstrame un caso de clientes con su contrato"];

let ok = 0, minDentro = 99, maxFuera = 0;
console.log("DENTRO DEL CONTENIDO (¿aparece la página esperada entre los 5 primeros?)");
for (const [q, esperado] of DENTRO) {
  const urls = buscar(indice, q, 5).map((x) => x.t.url);
  const top = buscar(indice, q, 5)[0]?.puntos ?? 0; minDentro = Math.min(minDentro, top);
  const acierto = urls.some((u) => u.includes(esperado));
  if (acierto) ok++;
  console.log(` ${acierto ? "SÍ" : "NO"}  ${q}${acierto ? "" : "  -> " + urls.slice(0, 3).join(", ")}`);
}
let fuera = 0;
console.log("\nFUERA DE ALCANCE (debe salir sin resultados, el bot responde que no lo encontró)");
for (const q of FUERA) {
  const r = buscar(indice, q, 5);
  maxFuera = Math.max(maxFuera, r[0]?.puntos ?? 0);
  if (!r.length) fuera++;
  console.log(` ${r.length ? "NO" : "SÍ"}  ${q}${r.length ? "  -> " + r[0].t.url : ""}`);
}
let b2b = 0;
console.log("\nB2B (debe rechazarse y derivar a Pablo)");
for (const q of B2B) { const r = esConsultaB2B(q); if (r) b2b++; console.log(` ${r ? "SÍ" : "NO"}  ${q}`); }
console.log(`\nPuntaje del primer resultado: mínimo dentro ${minDentro.toFixed(2)} · máximo fuera ${maxFuera.toFixed(2)}`);
const prohibidas = trozos.filter((t) => /empresas|propuestas|soluciones|clientes/i.test(t.url));
console.log(`\nResultado: dentro ${ok} de ${DENTRO.length} · fuera ${fuera} de ${FUERA.length} · B2B ${b2b} de ${B2B.length} · fragmentos con URL B2B: ${prohibidas.length}`);
process.exit(prohibidas.length ? 1 : 0);
