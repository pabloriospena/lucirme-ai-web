// Prompt listo (28 dic 2026). Los prompts de los caminos traen huecos en mayúsculas, como TAREA.
// Aquí se reconocen, se les pone etiqueta y se arma el texto con lo que escribió la persona. Sirve en el servidor y en el navegador.

export interface Hueco { clave: string; nombre: string; etiqueta: string; largo: boolean }
export type Trozo = { texto: string; hueco?: undefined } | { texto?: undefined; hueco: Hueco };

// Siglas que van en mayúsculas y no son huecos.
const SIGLAS = new Set(["API", "HTML", "CSS", "PDF", "CSV", "CRM", "KPI", "IVA", "NIT", "URL", "SEO", "RUT", "DNI", "FAQ", "PIN", "SMS", "ROI", "OKR", "PRD", "MVP", "UTM", "ERP"]);
// Palabra de tres o más mayúsculas, con las que le sigan: NOMBRE DE TU HOJA DE CÁLCULO, MI NEGOCIO.
const HUECO = /(?<![\p{L}\p{N}_])(?:MI |TU )?\p{Lu}{3,}(?: (?:\p{Lu}{2,})(?!\p{L}))*(?![\p{L}\p{N}_])/gu;

const conMayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Lo que va antes del hueco en su misma frase, para distinguir huecos que se repiten. */
const antes = (texto: string, i: number) => (texto.slice(0, i).split(/[.!?\n]/).pop() ?? "").trim();

export const partirPrompt = (texto: string): Trozo[] => {
  const hallados = [...texto.matchAll(HUECO)].filter((m) => !SIGLAS.has(m[0]));
  const veces = new Map<string, number>();
  for (const m of hallados) veces.set(m[0], (veces.get(m[0]) ?? 0) + 1);
  const vistos = new Map<string, number>();
  const trozos: Trozo[] = [];
  let desde = 0;
  for (const m of hallados) {
    const nombre = m[0];
    const i = m.index!;
    if (i > desde) trozos.push({ texto: texto.slice(desde, i) });
    const n = (vistos.get(nombre) ?? 0) + 1;
    vistos.set(nombre, n);
    const repetido = veces.get(nombre)! > 1;
    const base = conMayuscula(nombre.toLowerCase());
    const contexto = antes(texto, i);
    const resto = texto.slice(i + nombre.length).trim();
    trozos.push({ hueco: {
      clave: repetido ? `${nombre}#${n}` : nombre,
      nombre,
      etiqueta: repetido && contexto ? `${base} (${contexto.charAt(0).toLowerCase()}${contexto.slice(1)}…)` : base,
      // Un hueco suelto al final es para pegar algo largo.
      largo: (resto === "" || resto === ".") && /[.:?!]\s+$|\n$/.test(texto.slice(0, i)),
    } });
    desde = i + nombre.length;
  }
  if (desde < texto.length) trozos.push({ texto: texto.slice(desde) });
  return trozos;
};

export const huecosDe = (texto: string): Hueco[] => partirPrompt(texto).flatMap((t) => (t.hueco ? [t.hueco] : []));

export const armarTexto = (texto: string, valores: Record<string, string>) =>
  partirPrompt(texto).map((t) => (t.hueco ? valores[t.hueco.clave]?.trim() || t.hueco.nombre : t.texto)).join("");

export const IAS_PROMPT = [
  { clave: "chatgpt", nombre: "ChatGPT", url: "https://chatgpt.com/" },
  { clave: "claude", nombre: "Claude", url: "https://claude.ai/new" },
  { clave: "gemini", nombre: "Gemini", url: "https://gemini.google.com/app" },
  { clave: "copilot", nombre: "Copilot", url: "https://copilot.microsoft.com/" },
] as const;

/** Lo que es de la persona y se repite en cualquier camino. El resto se recuerda solo dentro de su camino. */
export const DE_LA_PERSONA = new Set(["NEGOCIO", "MI NEGOCIO", "CIUDAD"]);
