// Verifica que el chatbot de contenido no pueda leer páginas de clientes o empresas (B2B).
// Se ejecuta antes del build. Si algo prohibido entra en los patrones de src/lib/chat-paginas.ts, el build falla.
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const RAIZ = path.resolve(import.meta.dirname, "..");
const PAGINAS = path.join(RAIZ, "src/pages");
const fuente = readFileSync(path.join(RAIZ, "src/lib/chat-paginas.ts"), "utf8");

const bloque = fuente.match(/import\.meta\.glob\(\s*\[([\s\S]*?)\]/);
if (!bloque) { console.error("verificar-chat: no encontré los patrones en chat-paginas.ts"); process.exit(1); }
const patrones = [...bloque[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
const positivos = patrones.filter((p) => !p.startsWith("!"));
const negativos = patrones.filter((p) => p.startsWith("!")).map((p) => p.slice(1));

const lista = (dir) => readdirSync(dir).flatMap((n) => {
  const f = path.join(dir, n);
  return statSync(f).isDirectory() ? lista(f) : [f];
});
const rel = (f) => "../pages/" + path.relative(PAGINAS, f).split(path.sep).join("/");
const coincide = (r, p) => path.posix.matchesGlob(r, p);

const incluidas = lista(PAGINAS).filter((f) => f.endsWith(".astro")).map(rel)
  .filter((r) => positivos.some((p) => coincide(r, p)) && !negativos.some((p) => coincide(r, p)));

// Carpetas y páginas que nunca deben entrar al chatbot (clientes, empresas, formularios, Estud-IA, cuentas).
const CARPETAS = /^(empresas|propuestas?|soluciones.*|soluciones-personalizadas|presentaciones|forms|estudia-ia-.*|clientes?|taller.*|v2|api)$/i;
const ARCHIVOS = /^(empresas|propuesta|pagina-comercial|gracias.*|mi-cuenta|diagnostico.*)\.astro$/i;
const malas = incluidas.filter((r) => {
  const partes = r.replace("../pages/", "").split("/");
  const archivo = partes.pop();
  return partes.some((c) => CARPETAS.test(c)) || ARCHIVOS.test(archivo);
});

if (!incluidas.length) { console.error("verificar-chat: los patrones no incluyen ninguna página."); process.exit(1); }
if (malas.length) {
  console.error("verificar-chat: el chatbot podría leer páginas B2B o privadas:\n - " + malas.join("\n - "));
  process.exit(1);
}
console.log(`verificar-chat: ${incluidas.length} páginas permitidas, ninguna B2B.`);
