// Al Peso: lee el texto de las alertas de Bancolombia que llegan al correo. Sirve para lo que la persona pega y
// para lo que reenvía. Solo saca fecha, hora, valor, a quién y con qué medio. Los números se descartan.
import { limpiarDetalle, type Medio, type Nuevo, type Sentido } from "./movimientos.ts";

const VALOR = String.raw`(?:\$|COP)\s?(\d+(?:[.,]\d+)*)`;
const CUENTA = String.raw`\*+\s?\d+`;

/** "238.505,00", "12000.00" y "10.000" → pesos. El último separador con 2 cifras son los centavos. */
export const leerValor = (t: string) => {
  const centavos = /[.,](\d{2})$/.exec(t);
  const enteros = (centavos ? t.slice(0, -3) : t).replace(/[.,]/g, "");
  return Math.round(Number(enteros) + (centavos ? Number(centavos[1]) / 100 : 0));
};

const leerFecha = (t: string) => {
  const m = /(\d{4}|\d{2})\/(\d{2})\/(\d{4}|\d{2})/.exec(t);
  if (!m) return undefined;
  const [a, mes, b] = [m[1], m[2], m[3]];
  const [anio, dia] = a.length === 4 ? [a, b] : [b.length === 2 ? `20${b}` : b, a];
  const fecha = `${anio}-${mes}-${dia.padStart(2, "0")}`;
  const hora = /(?<![\d/])([01]?\d|2[0-3]):([0-5]\d)/.exec(t);
  return { fecha, hora: hora ? `${hora[1].padStart(2, "0")}:${hora[2]}` : "" };
};

interface Lectura { sentido: Sentido; detalle: string; categoria?: string; medio: Medio; generico?: boolean }
type Plantilla = [RegExp, (g: string[]) => Lectura & { valor: string }];

// El orden importa: de la frase más precisa a la más general.
const PLANTILLAS: Plantilla[] = [
  [new RegExp(String.raw`compraste\s+${VALOR}\s+en\s+(.{2,60}?)(?:\s+con\s+tu\s+(T\.?\s?(?:Deb|Cred))[^,]{0,30})?,?\s+el\s+(?=\d)`, "gi"),
    ([v, comercio, tarjeta]) => ({ valor: v, sentido: "sale", detalle: comercio, medio: /deb/i.test(tarjeta ?? "") ? "Tarjeta débito" : "Tarjeta de crédito" })],
  [new RegExp(String.raw`transferiste\s+${VALOR}\s+por\s+bot[oó]n\s+bancolombia\s+a\s+(.{2,60}?)\s+desde\s+producto`, "gi"),
    ([v, a]) => ({ valor: v, sentido: "sale", detalle: a, medio: "Cuenta" })],
  [new RegExp(String.raw`transferiste\s+${VALOR}\s+a\s+la\s+llave\s+\S+\s+desde\s+tu\s+cuenta\s+${CUENTA}\s+a\s+(.{2,60}?)\s+el\s+(?=\d)`, "gi"),
    ([v, a]) => ({ valor: v, sentido: "sale", detalle: a, medio: "Cuenta" })],
  [new RegExp(String.raw`transferiste\s+${VALOR}\s+a\s+la\s+llave\s+\S+\s+desde\s+tu\s+cuenta\s+${CUENTA}`, "gi"),
    ([v]) => ({ valor: v, sentido: "sale", detalle: "Transferencia a una llave", categoria: "Transferencias", medio: "Cuenta", generico: true })],
  [new RegExp(String.raw`transferiste\s+${VALOR}\s+desde\s+tu\s+cuenta\s+${CUENTA}\s+a\s+la\s+cuenta\s+${CUENTA}`, "gi"),
    ([v]) => ({ valor: v, sentido: "sale", detalle: "Transferencia a otra cuenta", categoria: "Transferencias", medio: "Cuenta", generico: true })],
  [new RegExp(String.raw`pagaste\s+${VALOR}\s+por\s+c[oó]digo\s+QR`, "gi"),
    ([v]) => ({ valor: v, sentido: "sale", detalle: "Pago por código QR", medio: "Cuenta", generico: true })],
  [new RegExp(String.raw`pagaste\s+${VALOR}\s+(?:a|en)\s+(?:tu\s+)?(?:tarjeta|T\.\s?Cred)`, "gi"),
    ([v]) => ({ valor: v, sentido: "sale", detalle: "Pago de tarjeta", categoria: "Pago de tarjeta", medio: "Cuenta", generico: true })],
  [new RegExp(String.raw`pagaste\s+${VALOR}\s+a\s+(.{2,60}?)\s+desde\s+(?:tu\s+)?(?:producto|cuenta)`, "gi"),
    ([v, a]) => ({ valor: v, sentido: "sale", detalle: a, medio: "Cuenta" })],
  [new RegExp(String.raw`recibiste\s+una\s+transferencia\s+por\s+${VALOR}\s+de\s+(.{2,60}?)\s+en\s+tu\s+cuenta`, "gi"),
    ([v, de]) => ({ valor: v, sentido: "entra", detalle: de, categoria: "Transferencias recibidas", medio: "Cuenta" })],
  [new RegExp(String.raw`recibiste\s+una\s+transferencia\s+de\s+(.{2,60}?)\s+por\s+${VALOR}\s+en\s+tu\s+cuenta`, "gi"),
    ([de, v]) => ({ valor: v, sentido: "entra", detalle: de, categoria: "Transferencias recibidas", medio: "Cuenta" })],
  [new RegExp(String.raw`recibiste\s+un\s+(?:pago|abono)(?:\s+(?:de\s+)?(?:n[oó]mina|proveedor(?:es)?))?\s+de\s+(.{2,60}?)\s+por\s+${VALOR}`, "gi"),
    ([de, v]) => ({ valor: v, sentido: "entra", detalle: de, categoria: "Sueldo y pagos", medio: "Cuenta" })],
  [new RegExp(String.raw`(?:hiciste\s+un\s+)?avance\s+de\s+${VALOR}`, "gi"),
    ([v]) => ({ valor: v, sentido: "entra", detalle: "Avance de tarjeta de crédito", categoria: "Avance de tarjeta", medio: "Tarjeta de crédito", generico: true })],
  [new RegExp(String.raw`retiraste\s+${VALOR}\s+de\s+tu\s+cuenta\s+de\s+inversi[oó]n`, "gi"),
    ([v]) => ({ valor: v, sentido: "entra", detalle: "Retiro de inversión", categoria: "Inversión", medio: "Cuenta", generico: true })],
  [new RegExp(String.raw`retiraste\s+${VALOR}`, "gi"),
    ([v]) => ({ valor: v, sentido: "sale", detalle: "Retiro en efectivo", categoria: "Efectivo", medio: "Cuenta", generico: true })],
];

export const textoPlano = (t: string) =>
  t.replace(/<(style|script)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ")
    .replace(/[\u00ad\u200b]/g, "").replace(/\s+/g, " ").trim();

/** noLeidos: valores en pesos que aparecen en el texto y no se pudieron convertir en un movimiento. */
export const leerAlertas = (crudo: string): { movimientos: Nuevo[]; noLeidos: number } => {
  const texto = textoPlano(String(crudo ?? "").slice(0, 200_000));
  const usados: [number, number][] = [];
  const hallados: { en: number; hasta: number; l: Lectura & { valor: string } }[] = [];
  for (const [re, armar] of PLANTILLAS) {
    for (const m of texto.matchAll(re)) {
      const [en, hasta] = [m.index, m.index + m[0].length];
      if (usados.some(([a, b]) => en < b && hasta > a)) continue;
      usados.push([en, hasta]);
      hallados.push({ en, hasta, l: armar(m.slice(1)) });
    }
  }
  hallados.sort((a, b) => a.en - b.en);
  const movimientos: Nuevo[] = [];
  let sinFecha = 0;
  hallados.forEach(({ en, hasta, l }, i) => {
    // La fecha va en la misma frase, antes de que empiece la alerta que sigue.
    const fin = Math.min(hallados[i + 1]?.en ?? texto.length, hasta + 200);
    const cuando = leerFecha(texto.slice(en, fin));
    const monto = leerValor(l.valor);
    if (!cuando || !monto) { sinFecha++; return; }
    const { valor: _, ...resto } = l;
    movimientos.push({ ...resto, detalle: limpiarDetalle(l.detalle.replace(/[,;.]+$/, "")), ...cuando, monto, origen: "banco" });
  });
  const otros = [...texto.matchAll(new RegExp(VALOR, "gi"))]
    .filter((m) => !usados.some(([a, b]) => m.index >= a && m.index < b)).length;
  return { movimientos, noLeidos: otros + sinFecha };
};
