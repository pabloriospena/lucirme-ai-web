// Búsqueda del chatbot de contenido de LuciRMe. Sin dependencias y sin acceso a la red.
// Lo usan el endpoint /api/chat y los scripts de verificación, por eso es JavaScript puro.

const STOP = new Set(
  "para como pero esto esta este esos esas unos unas una uno los las del con por que cual cuales sus mis tus nos les mas muy hay son ser fue era han sin sobre entre desde hasta donde cuando quien quiero puedo puede tengo tiene hacer hago algo todo toda todos todas ese eso aqui alli ahi tambien solo ya si no lo la el en de al y o a se me te su un".split(
    " "
  )
);

export function normalizar(texto) {
  return String(texto || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9ñ\s]/g, " ");
}

// Tokens con una raíz corta (primeras 6 letras) para que "presentaciones" y "presentación" coincidan.
export function tokens(texto) {
  return normalizar(texto)
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !STOP.has(t))
    .map((t) => t.slice(0, 6));
}

// Quita lo que no es texto para leer: etiquetas, estilos, scripts, imports y nombres de variables.
export function textoDeAstro(raw) {
  return String(raw || "")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/^\s*import\s.+$/gm, " ")
    .replace(/^\s*(export\s+)?(const|let)\s+[\w$]+(\s*:\s*[^=]+)?\s*=\s*/gm, " ")
    .replace(/^---\s*$/gm, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/[{}`]/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}

// Parte un texto largo en trozos de unos max caracteres, cortando por párrafos.
export function trocear(texto, max = 900) {
  const partes = String(texto || "").split(/\n+/).map((p) => p.trim()).filter(Boolean);
  const trozos = [];
  let actual = "";
  for (const p of partes) {
    if ((actual + " " + p).length > max && actual) {
      trozos.push(actual);
      actual = p;
    } else {
      actual = actual ? actual + " " + p : p;
    }
  }
  if (actual) trozos.push(actual);
  return trozos.flatMap((t) => (t.length > max * 1.6 ? t.match(new RegExp(`.{1,${max}}`, "gs")) : [t]));
}

// Índice BM25. trozos: [{ id, titulo, url, texto, tipo }]
export function crearIndice(trozos) {
  const docs = trozos.map((t) => {
    const toks = tokens(`${t.titulo} ${t.titulo} ${t.texto}`);
    const tf = new Map();
    for (const k of toks) tf.set(k, (tf.get(k) || 0) + 1);
    return { t, tf, largo: toks.length };
  });
  const N = docs.length || 1;
  const df = new Map();
  for (const d of docs) for (const k of d.tf.keys()) df.set(k, (df.get(k) || 0) + 1);
  const promedio = docs.reduce((a, d) => a + d.largo, 0) / N || 1;
  return { docs, df, N, promedio };
}

export function buscar(indice, pregunta, n = 5) {
  const qs = [...new Set(tokens(pregunta))];
  if (!qs.length) return [];
  const k1 = 1.4, b = 0.75;
  const puntos = indice.docs.map((d) => {
    let s = 0;
    for (const q of qs) {
      const f = d.tf.get(q);
      if (!f) continue;
      const idf = Math.log(1 + (indice.N - (indice.df.get(q) || 0) + 0.5) / ((indice.df.get(q) || 0) + 0.5));
      s += (idf * f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.largo) / indice.promedio));
    }
    return { t: d.t, puntos: s };
  });
  return puntos.filter((x) => x.puntos > 0).sort((a, b2) => b2.puntos - a.puntos).slice(0, n);
}

// Deja como mucho `porPagina` fragmentos de la misma dirección y corta en n.
export function variar(resultados, n = 5, porPagina = 2) {
  const cuenta = new Map();
  return resultados.filter((r) => {
    const c = (cuenta.get(r.t.url) || 0) + 1;
    cuenta.set(r.t.url, c);
    return c <= porPagina;
  }).slice(0, n);
}

// Pone el punto que el modelo deja sin poner al final de un paso o de una línea con enlace. No toca prompts copiados.
export function puntuar(texto) {
  const lineas = String(texto || "").split("\n");
  const ultima = lineas.reduce((u, l, i) => (l.trim() ? i : u), -1);
  return lineas.map((linea, i) => {
    const l = linea.trimEnd();
    const esPaso = /^\s*(Primero|Segundo|Tercero|Después|Luego|Por último|Al final)\b/.test(l) || l.includes("](/");
    if (!l || (!esPaso && i !== ultima) || !/[a-záéíóúñ0-9)]$/i.test(l)) return linea;
    return `${l}.`;
  }).join("\n");
}

// Preguntas sobre los clientes de LuciRMe o sus propuestas a empresas: el chatbot no las responde, las deriva a Pablo.
// Las palabras cliente, propuesta, cotización y contrato solas no cuentan, porque hay productos publicados sobre eso.
const B2B = /(qui[eé]n(es)?\s+(son|es)\s+(tus|sus|los)\s+clientes|(con|para)\s+qu[eé]\s+(clientes|empresas)\s+(has|han|ha)\s+trabajado|clientes\s+de\s+(lucirme|pablo)|(tus|sus)\s+casos\s+de\s+(clientes|[eé]xito)|casos\s+de\s+clientes|propuestas?\s+que\s+(le\s+|les\s+)?(has|han|ha)?\s*(enviado|mandado|hecho|enviaste|mandaste|hiciste))/i;
export const esConsultaB2B = (texto) => B2B.test(String(texto || ""));
