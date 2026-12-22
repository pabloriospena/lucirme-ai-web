// Formato del contenido de pago: un subconjunto pequeño de Markdown que se convierte en bloques.
// El texto vive en la tabla contenido_pago, nunca en el repositorio. Aquí no se genera HTML: cada bloque lo pinta
// un componente, así que lo que venga de la base no puede meter etiquetas ni código en la página.
export interface SeccionPago {
  titulo: string;
  /** Grupo del índice en las guías largas. */
  categoria?: string;
  /** Las secciones con módulo se leen un módulo por pantalla. */
  modulo?: string;
  md?: string;
  // Formato anterior, el de Pasos 5 a 7 y el Kit de Evidencia.
  parrafos?: string[];
  prompt?: string;
}

export type Bloque =
  | { tipo: "p" | "h3" | "nota"; texto: string }
  | { tipo: "lista"; numerada: boolean; desde: number; items: string[] }
  | { tipo: "tabla"; cabecera: string[]; filas: string[][] }
  | { tipo: "prompt"; texto: string };

export type Trozo = { tipo: "texto" | "fuerte" | "codigo"; texto: string } | { tipo: "enlace"; texto: string; url: string };

const fila = (l: string) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
const ES_SEPARADOR = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
const INICIO = /^\s*(```|### |> |[-*] |\d{1,3}\. |\|)/;

export const bloquesDe = (md: string): Bloque[] => {
  const lineas = md.replace(/\r/g, "").split("\n");
  const bloques: Bloque[] = [];
  let i = 0;
  while (i < lineas.length) {
    const l = lineas[i];
    if (!l.trim()) { i++; continue; }
    if (/^\s*```/.test(l)) {
      const cuerpo: string[] = [];
      for (i++; i < lineas.length && !/^\s*```\s*$/.test(lineas[i]); i++) cuerpo.push(lineas[i]);
      i++;
      bloques.push({ tipo: "prompt", texto: cuerpo.join("\n").trim() });
    } else if (l.startsWith("### ")) {
      bloques.push({ tipo: "h3", texto: l.slice(4).trim() });
      i++;
    } else if (l.startsWith("> ")) {
      const t: string[] = [];
      for (; i < lineas.length && lineas[i].startsWith("> "); i++) t.push(lineas[i].slice(2).trim());
      bloques.push({ tipo: "nota", texto: t.join(" ") });
    } else if (/^\s*\|/.test(l) && ES_SEPARADOR.test(lineas[i + 1] ?? "")) {
      const cabecera = fila(l);
      const filas: string[][] = [];
      for (i += 2; i < lineas.length && /^\s*\|/.test(lineas[i]); i++) filas.push(fila(lineas[i]));
      bloques.push({ tipo: "tabla", cabecera, filas });
    } else if (/^\s*([-*]|\d{1,3}\.) /.test(l)) {
      const numerada = /^\s*\d/.test(l);
      const marca = numerada ? /^\s*\d{1,3}\. / : /^\s*[-*] /;
      const desde = numerada ? Number(l.trim().split(".")[0]) : 1;
      const items: string[] = [];
      for (; i < lineas.length && marca.test(lineas[i]); i++) items.push(lineas[i].replace(marca, "").trim());
      bloques.push({ tipo: "lista", numerada, desde, items });
    } else {
      const t = [l.trim()];
      for (i++; i < lineas.length && lineas[i].trim() && !INICIO.test(lineas[i]); i++) t.push(lineas[i].trim());
      bloques.push({ tipo: "p", texto: t.join(" ") });
    }
  }
  return bloques;
};

/** Negrita, código y enlaces https dentro de una línea. Todo lo demás queda como texto. */
export const trozosDe = (texto: string): Trozo[] => {
  const trozos: Trozo[] = [];
  const marca = /\*\*([^*]+)\*\*|`([^`]+)`|\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g;
  let hasta = 0;
  for (let m = marca.exec(texto); m; m = marca.exec(texto)) {
    if (m.index > hasta) trozos.push({ tipo: "texto", texto: texto.slice(hasta, m.index) });
    if (m[1]) trozos.push({ tipo: "fuerte", texto: m[1] });
    else if (m[2]) trozos.push({ tipo: "codigo", texto: m[2] });
    else trozos.push({ tipo: "enlace", texto: m[3], url: m[4] });
    hasta = m.index + m[0].length;
  }
  if (hasta < texto.length) trozos.push({ tipo: "texto", texto: texto.slice(hasta) });
  return trozos;
};

/** Los idiomas de las guías, con los textos fijos de cada uno. */
export const IDIOMAS = {
  es: { nombre: "Español", copiar: "Copiar prompt", copiado: "Copiado", falla: "Selecciona el texto y cópialo" },
  en: { nombre: "English", copiar: "Copy prompt", copiado: "Copied", falla: "Select the text and copy it" },
  ja: { nombre: "日本語", copiar: "プロンプトをコピー", copiado: "コピーしました", falla: "テキストを選択してコピーしてください" },
} as const;
export type Idioma = keyof typeof IDIOMAS;

/** Una guía gratis en un idioma. */
export interface GuiaEnIdioma {
  titulo: string;
  descripcion: string;
  borrador: string;
  /** Etiqueta de tema, si cambia con el idioma. */
  tema?: string;
  aprendes: string[];
  secciones: SeccionPago[];
}

/** Módulos en el orden en que aparecen. Vacío si el contenido se lee en una sola página. */
export const modulosDe = (secciones: SeccionPago[]) => [...new Set(secciones.map((s) => s.modulo).filter((m): m is string => Boolean(m)))];

/** Índice de una guía larga: por categoría si las hay, y si no por sección cuando son muchas. */
export const indiceDe = (secciones: SeccionPago[]) => {
  const grupos: { categoria: string; items: { id: string; titulo: string }[] }[] = [];
  if (!secciones.some((s) => s.categoria) && secciones.length < 6) return grupos;
  secciones.forEach((s, i) => {
    const categoria = s.categoria ?? "";
    let g = grupos.find((x) => x.categoria === categoria);
    if (!g) grupos.push((g = { categoria, items: [] }));
    g.items.push({ id: `s${i + 1}`, titulo: s.titulo });
  });
  return grupos;
};
