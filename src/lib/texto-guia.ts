// Convierte el texto completo de una guía en bloques para pintar sin HTML crudo.
// Admite un subconjunto pequeño: títulos con #, ## o ###, listas con - o 1., **negrilla**,
// bloques para copiar entre ``` y tablas con | (la segunda fila |---| se ignora). Lo demás son párrafos.
// Nunca devuelve HTML: la página pinta cada bloque con elementos de Astro, que escapan el texto.

export type Parte = { texto: string; negrilla: boolean };
export type Bloque =
  | { tipo: "titulo"; nivel: 2 | 3; partes: Parte[] }
  | { tipo: "parrafo"; partes: Parte[] }
  | { tipo: "lista"; ordenada: boolean; items: Parte[][] }
  | { tipo: "codigo"; texto: string }
  | { tipo: "tabla"; encabezado: Parte[][]; filas: Parte[][][] };

export const partes = (linea: string): Parte[] => {
  const trozos = linea.split("**");
  // Con un ** sin cerrar, ese ** se queda como texto.
  if (trozos.length % 2 === 0) trozos.splice(-2, 2, `${trozos.at(-2)}**${trozos.at(-1)}`);
  return trozos.map((texto, i) => ({ texto, negrilla: i % 2 === 1 })).filter((p) => p.texto !== "");
};

const celdas = (linea: string) => linea.trim().replace(/^\||\|$/g, "").split("|").map((c) => partes(c.trim()));
const esSeparador = (linea: string) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(linea);
const ITEM = /^\s*(?:([-*])|(\d+)[.)])\s+(.*)$/;

export const bloquesGuia = (texto: string): Bloque[] => {
  const lineas = texto.replace(/\r\n/g, "\n").split("\n");
  const bloques: Bloque[] = [];
  let parrafo: string[] = [];
  const cerrarParrafo = () => {
    if (parrafo.length) bloques.push({ tipo: "parrafo", partes: partes(parrafo.join(" ")) });
    parrafo = [];
  };
  for (let i = 0; i < lineas.length; i++) {
    const linea = lineas[i]!;
    if (/^\s*```/.test(linea)) {
      cerrarParrafo();
      const codigo: string[] = [];
      for (i++; i < lineas.length && !/^\s*```/.test(lineas[i]!); i++) codigo.push(lineas[i]!);
      bloques.push({ tipo: "codigo", texto: codigo.join("\n") });
      continue;
    }
    const t = /^(#{1,3})\s+(.*)$/.exec(linea);
    if (t) {
      cerrarParrafo();
      bloques.push({ tipo: "titulo", nivel: t[1]!.length === 3 ? 3 : 2, partes: partes(t[2]!.trim()) });
      continue;
    }
    if (/^\s*\|/.test(linea)) {
      cerrarParrafo();
      const filas: string[] = [];
      for (; i < lineas.length && /^\s*\|/.test(lineas[i]!); i++) filas.push(lineas[i]!);
      i--;
      const [primera, ...resto] = filas;
      bloques.push({ tipo: "tabla", encabezado: celdas(primera!), filas: resto.filter((f) => !esSeparador(f)).map(celdas) });
      continue;
    }
    const item = ITEM.exec(linea);
    if (item) {
      cerrarParrafo();
      const ordenada = Boolean(item[2]);
      const items: Parte[][] = [];
      for (; i < lineas.length; i++) {
        const m = ITEM.exec(lineas[i]!);
        if (!m || Boolean(m[2]) !== ordenada) break;
        items.push(partes(m[3]!.trim()));
      }
      i--;
      bloques.push({ tipo: "lista", ordenada, items });
      continue;
    }
    if (linea.trim() === "") cerrarParrafo();
    else parrafo.push(linea.trim());
  }
  cerrarParrafo();
  return bloques;
};
