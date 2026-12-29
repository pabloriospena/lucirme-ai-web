// Una tabla pegada desde Excel, Sheets, el extracto del banco o una respuesta de Gemini. Se reconocen las columnas
// y la persona las puede corregir antes de guardar. Sin dependencias: corre en el navegador y en el servidor.
import {
  CATEGORIAS_GASTO, CATEGORIAS_INGRESO, CATEGORIAS_NEUTRAS, CATEGORIAS_OBLIGACION, categorizar, esFecha, limpiarDetalle, sinTildes,
  MAX_MONTO, type Nuevo, type Sentido,
} from "./movimientos.ts";

export const CAMPOS = ["fecha", "detalle", "valor", "cargo", "abono", "categoria", "tipo", "dia"] as const;
export type Campo = (typeof CAMPOS)[number];
export type Columnas = Partial<Record<Campo, number>>;
export type Como = "movimientos" | "obligaciones";
export interface Tabla { encabezado: string[]; filas: string[][]; columnas: Columnas; como: Como }
export const MAX_FILAS = 1000;

const partirComas = (linea: string) => {
  const celdas: string[] = [];
  let celda = "", comillas = false;
  for (let i = 0; i < linea.length; i++) {
    const c = linea[i];
    if (c === '"') {
      if (comillas && linea[i + 1] === '"') { celda += '"'; i++; }
      else comillas = !comillas;
    } else if (c === "," && !comillas) { celdas.push(celda); celda = ""; }
    else celda += c;
  }
  return [...celdas, celda];
};

const partir = (lineas: string[]): string[][] => {
  const casiTodas = (r: RegExp) => lineas.filter((l) => r.test(l)).length >= lineas.length * 0.6;
  if (lineas.some((l) => l.includes("\t"))) return lineas.map((l) => l.split("\t"));
  if (casiTodas(/\|/)) return lineas.filter((l) => !/^[\s|:-]+$/.test(l)).map((l) => l.replace(/^\s*\||\|\s*$/g, "").split("|"));
  if (casiTodas(/;/)) return lineas.map((l) => l.split(";"));
  if (casiTodas(/\S\s{2,}\S/)) return lineas.map((l) => l.trim().split(/\s{2,}/));
  return lineas.map(partirComas);
};

/** "$ 1.350.000", "-45.000", "(45.000)", "45,000.50". Devuelve undefined si no es plata. */
export const leerDinero = (celda: string): number | undefined => {
  let t = celda.replace(/cop|\$|\s|\*/gi, "");
  const negativo = /^\(.*\)$/.test(t) || /^-|-$/.test(t);
  t = t.replace(/^\(|\)$/g, "").replace(/^[+-]|-$/g, "");
  const centavos = /[.,](\d{1,2})$/.exec(t);
  const enteros = centavos ? t.slice(0, -centavos[0].length) : t;
  if (!/^(\d{1,3}([.,']\d{3})+|\d+)$/.test(enteros)) return undefined;
  const n = Math.round(Number(enteros.replace(/[.,']/g, "")) + (centavos ? Number(`0.${centavos[1]}`) : 0));
  return n <= MAX_MONTO ? (negativo ? -n : n) : undefined;
};

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const dos = (n: number | string) => String(n).padStart(2, "0");

/** La fecha en AAAA-MM-DD. Sin año se toma la más reciente que no sea futura. */
export const leerFechaCelda = (celda: string, hoy: string): string | undefined => {
  const t = sinTildes(celda).replace(/,/g, " ").trim();
  const armar = (a: string | undefined, mes: number, dia: number) => {
    const anio = a ? Number(a.length === 2 ? `20${a}` : a) : Number(hoy.slice(0, 4));
    const f = `${anio}-${dos(mes)}-${dos(dia)}`;
    if (!esFecha(f)) return undefined;
    return !a && f > hoy ? `${anio - 1}${f.slice(4)}` : f;
  };
  let m = /^(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/.exec(t);
  if (m) return armar(m[1], Number(m[2]), Number(m[3]));
  m = /^(\d{1,2})[-/.](\d{1,2})(?:[-/.](\d{4}|\d{2}))?(?![\d.,])/.exec(t);
  if (m) {
    let [dia, mes] = [Number(m[1]), Number(m[2])];
    if (mes > 12 && dia <= 12) [dia, mes] = [mes, dia];
    return armar(m[3], mes, dia);
  }
  m = /^(\d{1,2})(?:\s+de)?[\s-]+([a-z]{3,})\.?(?:(?:\s+de)?[\s-]+(\d{4}|\d{2}))?(?![a-z\d])/.exec(t);
  if (m) return MESES.includes(m[2].slice(0, 3)) ? armar(m[3], MESES.indexOf(m[2].slice(0, 3)) + 1, Number(m[1])) : undefined;
  m = /^([a-z]{3,})\.?\s+(\d{1,2})(?:(?:\s+de)?\s+(\d{4}))?(?!\d)/.exec(t);
  if (m && MESES.includes(m[1].slice(0, 3))) return armar(m[3], MESES.indexOf(m[1].slice(0, 3)) + 1, Number(m[2]));
  return undefined;
};

const leerDia = (celda: string, hoy: string) => {
  const solo = /^(?:d[ií]a\s*)?(\d{1,2})$/i.exec(celda.trim())?.[1];
  const d = solo ? Number(solo) : Number(leerFechaCelda(celda, hoy)?.slice(8, 10));
  return d >= 1 && d <= 31 ? d : undefined;
};

// El orden importa: "Fecha de vencimiento" es el día en que vence y "Tipo de gasto" es el tipo.
const NOMBRES: [Campo, RegExp][] = [
  ["dia", /venc|^dia\b|dia de pago|fecha limite|corte/],
  ["fecha", /fecha|date/],
  ["categoria", /categor/],
  ["tipo", /^tipo/],
  ["detalle", /detalle|descrip|concepto|comercio|establecimiento|nombre|obligaci|referencia|movimiento|servicio|^que\b/],
  ["cargo", /debito|cargo|salida|retiro|egreso/],
  ["abono", /credito|abono|entrada|ingreso|deposito/],
  ["valor", /valor|monto|importe|total|cuanto|precio|cuota|gasto|pago/],
];

const inferir = (filas: string[][], hoy: string): Columnas => {
  const n = Math.max(0, ...filas.map((f) => f.length));
  const cols = Array.from({ length: n }, (_, i) => {
    const v = filas.map((f) => (f[i] ?? "").trim()).filter(Boolean);
    return {
      i,
      fechas: v.filter((x) => leerFechaCelda(x, hoy)).length,
      dias: v.filter((x) => /^\d{1,2}$/.test(x) && Number(x) >= 1 && Number(x) <= 31).length,
      plata: v.filter((x) => !leerFechaCelda(x, hoy) && Math.abs(leerDinero(x) ?? 0) >= 100).length,
      texto: v.filter((x) => /\p{L}{2}/u.test(x) && !leerFechaCelda(x, hoy) && leerDinero(x) === undefined).join("").length,
      llenas: v.length,
    };
  });
  const mejor = (k: "fechas" | "dias" | "plata" | "texto", usados: (number | undefined)[]) =>
    cols.filter((c) => !usados.includes(c.i) && c[k] > 0 && (k === "texto" || c[k] >= c.llenas * 0.5)).sort((a, b) => b[k] - a[k])[0]?.i;
  const fecha = mejor("fechas", []);
  const valor = mejor("plata", [fecha]);
  const detalle = mejor("texto", [fecha, valor]);
  const dia = fecha === undefined ? mejor("dias", [valor, detalle]) : undefined;
  return { ...(fecha !== undefined && { fecha }), ...(valor !== undefined && { valor }), ...(detalle !== undefined && { detalle }), ...(dia !== undefined && { dia }) };
};

export const comoPorDefecto = (c: Columnas): Como => (c.dia !== undefined || c.fecha === undefined ? "obligaciones" : "movimientos");

export const leerTabla = (texto: string, hoy: string): Tabla | undefined => {
  const lineas = String(texto ?? "").split(/\r?\n/).filter((l) => l.trim()).slice(0, MAX_FILAS + 3);
  if (!lineas.length) return undefined;
  let filas = partir(lineas).map((f) => f.map((c) => c.replace(/\*\*/g, "").trim())).filter((f) => f.filter(Boolean).length > 1);
  if (!filas.length) return undefined;
  const esDato = (c: string) => Boolean(leerFechaCelda(c, hoy)) || leerDinero(c) !== undefined;
  const conTitulos = !filas[0].some(esDato);
  const encabezado = conTitulos ? filas[0] : filas[0].map((_, i) => `Columna ${i + 1}`);
  if (conTitulos) filas = filas.slice(1);
  if (!filas.length) return undefined;

  const columnas: Columnas = {};
  if (conTitulos) {
    encabezado.forEach((titulo, i) => {
      const t = sinTildes(titulo);
      if (/saldo/.test(t)) return;
      const campo = NOMBRES.find(([c, r]) => columnas[c] === undefined && r.test(t))?.[0];
      if (campo) columnas[campo] = i;
    });
  }
  // Lo que los títulos no dijeron se saca de lo que hay en cada columna.
  const porContenido = inferir(filas, hoy);
  const usadas = new Set(Object.values(columnas));
  for (const c of ["fecha", "valor", "detalle", "dia"] as const) {
    const i = porContenido[c];
    const sobra = (c === "valor" && (columnas.cargo !== undefined || columnas.abono !== undefined)) || (c === "dia" && columnas.fecha !== undefined);
    if (columnas[c] === undefined && i !== undefined && !usadas.has(i) && !sobra) { columnas[c] = i; usadas.add(i); }
  }
  return { encabezado, filas: filas.slice(0, MAX_FILAS), columnas, como: comoPorDefecto(columnas) };
};

const buscarCategoria = (t: string, lista: readonly string[]) => lista.find((c) => sinTildes(c) === sinTildes(t).trim());

export const movimientosDeTabla = (t: Tabla, hoy: string) => {
  const c = t.columnas;
  const celda = (f: string[], campo: Campo) => (c[campo] === undefined ? "" : f[c[campo]!] ?? "");
  // Si la columna de valor trae negativos, lo positivo es plata que entra.
  const conSigno = t.filas.some((f) => (leerDinero(celda(f, "valor")) ?? 0) < 0);
  const movimientos: Nuevo[] = [];
  let omitidas = 0;
  for (const f of t.filas) {
    const fecha = leerFechaCelda(celda(f, "fecha"), hoy);
    const cargo = Math.abs(leerDinero(celda(f, "cargo")) ?? 0);
    const abono = Math.abs(leerDinero(celda(f, "abono")) ?? 0);
    const valor = leerDinero(celda(f, "valor")) ?? 0;
    const monto = cargo || abono || Math.abs(valor);
    if (!fecha || !monto) { omitidas++; continue; }
    const tipo = sinTildes(celda(f, "tipo"));
    const categoria = buscarCategoria(celda(f, "categoria"), [...CATEGORIAS_GASTO, ...CATEGORIAS_INGRESO, ...CATEGORIAS_NEUTRAS]);
    const sentido: Sentido = cargo ? "sale" : abono ? "entra"
      : /ingreso|entrada|credito|abono|recib/.test(tipo) && !/tarjeta/.test(tipo) ? "entra"
      : /gasto|salida|debito|egreso|compra|pago/.test(tipo) ? "sale"
      : conSigno ? (valor < 0 ? "sale" : "entra")
      : categoria && (CATEGORIAS_INGRESO as readonly string[]).includes(categoria) ? "entra" : "sale";
    movimientos.push({ fecha, hora: "", monto, sentido, detalle: limpiarDetalle(celda(f, "detalle")), medio: "", origen: "tabla", categoria });
  }
  return { movimientos, omitidas };
};

export interface FilaObligacion { nombre: string; monto: number; dia: number; categoria: string }

export const obligacionesDeTabla = (t: Tabla, hoy: string) => {
  const c = t.columnas;
  const celda = (f: string[], campo: Campo) => (c[campo] === undefined ? "" : f[c[campo]!] ?? "");
  const obligaciones: FilaObligacion[] = [];
  let omitidas = 0;
  for (const f of t.filas) {
    const nombre = limpiarDetalle(celda(f, "detalle")).slice(0, 40).trim();
    const monto = Math.abs(leerDinero(celda(f, "valor")) ?? leerDinero(celda(f, "cargo")) ?? 0);
    const dia = leerDia(celda(f, c.dia !== undefined ? "dia" : "fecha"), hoy);
    // La fila de totales no es una obligación.
    if (!nombre || !monto || !dia || /^total/.test(sinTildes(nombre))) { omitidas++; continue; }
    const dicha = buscarCategoria(celda(f, "categoria"), CATEGORIAS_OBLIGACION);
    const supuesta = /tarjeta/.test(sinTildes(nombre)) ? "Pago de tarjeta" : categorizar({ sentido: "sale", detalle: nombre } as Nuevo, {});
    obligaciones.push({ nombre, monto, dia, categoria: dicha ?? supuesta });
  }
  return { obligaciones, omitidas };
};

/** Las columnas que corrige la persona, solo las que existen en la tabla. */
export const columnasValidas = (t: Tabla, c: unknown): Columnas => Object.fromEntries(
  CAMPOS.flatMap((campo) => {
    const i = (c as Record<string, unknown>)?.[campo];
    return Number.isInteger(i) && (i as number) >= 0 && (i as number) < t.encabezado.length ? [[campo, i as number]] : [];
  }),
);
