// Lee lo que la persona dicta, escribe o pega: "almuerzo 18 mil, gasolina 60 mil y ayer mercado 230.000".
// Sin inteligencia artificial: corre en el navegador y la persona revisa antes de guardar.
import { activa, categorizar, limpiarDetalle, moverDias, sinTildes, type Gasto, type Obligacion } from "./movimientos.ts";
import { leerDinero, leerTabla } from "./tabla.ts";

// "18 mil", "230.000", "1,5 millones", "millón y medio", "2 millones 300".
const NUM = /(\$\s?)?(\d{1,3}(?:[.,]\d{3})+|\d+(?:[.,]\d+)?)\s*(millones|millón|millon|mil|lucas|k)?(?![a-záéíóúñ])(\s+y\s+medio)?(\s+(\d{1,3})(?:\s*mil)?(?!\d|[.,]\d|\s*(?:millon|millón|de\b)))?|(un\s+|medio\s+)?(?<![a-záéíóúñ])(millón|millon)(?![a-záéíóúñ])(\s+y\s+medio)?(\s+(\d{1,3})(?:\s*mil)?(?!\d|[.,]\d))?/gi;

const valorDe = (x: RegExpMatchArray) => {
  if (x[8]) {
    let v = /medio/i.test(x[7] ?? "") ? 500_000 : 1_000_000;
    if (x[9]) v += 500_000;
    if (x[11]) v += Number(x[11]) * 1000;
    return v;
  }
  const u = sinTildes(x[3] ?? "");
  let n = /^\d{1,3}([.,]\d{3})+$/.test(x[2]) ? Number(x[2].replace(/[.,]/g, "")) : Number(x[2].replace(",", "."));
  if (u.startsWith("millon")) {
    n *= 1_000_000;
    if (x[4]) n += 500_000;
    if (x[6]) n += Number(x[6]) * 1000;
  } else if (u) {
    n *= 1000;
    if (x[4]) n += 500;
  }
  return Math.round(n);
};
const valores = (t: string) => [...t.matchAll(NUM)];

/** El primer valor que aparezca, o 0. */
export const valorDicho = (t: string) => {
  const x = valores(String(t))[0];
  return x ? valorDe(x) : 0;
};

// "y", o "e" antes de i: "energía 160 mil e internet 90 mil".
const limpiar = (t: string) => t
  .replace(/^(?:[\s,.;:-]|y\s|e\s(?=h?[ií]))+/i, "")
  .replace(/^(hoy|ayer|anoche|antier|anteayer)(?:\s+|$)/i, "")
  .replace(/^(gast[eé]|pagu[eé]|compr[eé]|fueron|fue|me gast[eé])(?:\s+|$)/i, "")
  .replace(/^(en|de|por|el|la|los|las|un|una)(?:\s+|$)/i, "")
  .replace(/[\s,.;:-]+(por|de|en|y|es|son|fue|fueron|a)?\s*$/i, "")
  .replace(/(?:^|\s+)(hoy|ayer|anoche|antier|anteayer)\s*$/i, "")
  .replace(/^(en|de|por|y)$/i, "")
  .trim();
const mayus = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t);

const ENTRA = /sueldo|me pagaron|me consignaron|ingres|me entr|me lleg/i;

export const leerGastos = (texto: string, hoy: string): Gasto[] => {
  const out: Gasto[] = [];
  for (const trozo of String(texto ?? "").slice(0, 5000).split(/\n|;/)) {
    const hallados = valores(trozo).filter((x) => valorDe(x) >= 100);
    let desde = 0;
    hallados.forEach((x, i) => {
      const antes = trozo.slice(desde, x.index);
      let nombre = limpiar(antes);
      let fin = x.index + x[0].length;
      // Lo que dice cuándo fue puede ir antes o después del valor.
      let cuando = antes;
      if (!nombre) {
        // "20 mil en taxi": el nombre viene después del valor.
        const hasta = hallados[i + 1]?.index ?? trozo.length;
        const despues = trozo.slice(fin, hasta).split(/,|\.\s|\sy\s|\se\s(?=h?[ií])/i)[0];
        nombre = limpiar(despues);
        if (nombre) { fin += despues.length; cuando += despues; }
      }
      desde = fin;
      const entra = ENTRA.test(antes) || ENTRA.test(nombre);
      if (entra && /^me\s/i.test(nombre)) nombre = "Ingreso";
      const dias = /\b(antier|anteayer)\b/i.test(cuando) ? -2 : /\b(ayer|anoche)\b/i.test(cuando) ? -1 : 0;
      const detalle = mayus(limpiarDetalle(nombre)) || (entra ? "Ingreso" : "Sin nombre");
      out.push({ detalle, monto: valorDe(x), fecha: dias ? moverDias(hoy, dias) : hoy, sentido: entra ? "entra" : "sale" });
    });
  }
  return out;
};

export interface FilaDicha { nombre: string; monto: number; dia: number; categoria: string }

export const categoriaObligacion = (nombre: string) => {
  const t = sinTildes(nombre);
  if (/tarjeta/.test(t)) return "Pago de tarjeta";
  if (/\bcuota|credito|prestamo|\bdeuda/.test(t)) return "Pago de deuda";
  return categorizar({ sentido: "sale", detalle: nombre }, {});
};

/** "Arriendo 1.200.000 el 5 y internet 90 mil el 15". */
export const leerObligaciones = (texto: string): FilaDicha[] => {
  const out: FilaDicha[] = [];
  const trozos = String(texto ?? "").slice(0, 5000).split(/\n|;|\.\s|,\s+/).flatMap((linea) => {
    // Una "y" o una "e" separa dos obligaciones solo si lo de antes ya trae su valor.
    // Quedan los trozos en las posiciones pares y la conjunción de cada corte en las impares.
    const partes = linea.split(/\s+(y(?!\s+medio\b)|e(?=\s+h?[ií]))\s+/i);
    const juntas = [partes[0]];
    for (let i = 2; i < partes.length; i += 2) {
      const ultima = juntas.at(-1)!;
      if (valorDicho(ultima) >= 100) juntas.push(partes[i]);
      else juntas[juntas.length - 1] = `${ultima} ${partes[i - 1]} ${partes[i]}`;
    }
    return juntas;
  });
  for (const linea of trozos) {
    let dia = 0;
    const sin = linea.replace(/\b(?:el|d[ií]a|los)\s+(\d{1,2})\b(?![.,]\d|\s*(?:mil|mill))/i, (m, d) => {
      if (Number(d) >= 1 && Number(d) <= 31) { dia = Number(d); return " "; }
      return m;
    });
    const x = valores(sin).find((v) => valorDe(v) >= 100);
    if (!x) continue;
    const nombre = mayus(limpiarDetalle(limpiar(sin.slice(0, x.index)) || limpiar(sin.slice(x.index + x[0].length)))).slice(0, 40).trim();
    if (nombre) out.push({ nombre, monto: valorDe(x), dia: dia || 1, categoria: categoriaObligacion(nombre) });
  }
  return out;
};

/** La obligación que ese gasto parece pagar, entre las que ese mes no están pagadas. */
export const obligacionDe = (detalle: string, obligaciones: Obligacion[], mes: string) => {
  const a = sinTildes(detalle).trim();
  if (a.length < 3) return undefined;
  return obligaciones.find((o) => {
    const b = sinTildes(o.nombre).trim();
    return activa(o, mes) && !o.pagos[mes] && (a.includes(b) || b.includes(a) || (/\bepm\b/.test(a) && /energia|agua|gas\b/.test(b)));
  });
};

/** Si lo pegado es una tabla con una columna de valores, y no frases. */
export const esTabla = (texto: string, hoy: string) => {
  const t = leerTabla(texto, hoy);
  const col = t?.columnas.valor ?? t?.columnas.cargo ?? t?.columnas.abono;
  return Boolean(t && col !== undefined && t.filas.some((f) => Math.abs(leerDinero(f[col] ?? "") ?? 0) >= 100));
};
