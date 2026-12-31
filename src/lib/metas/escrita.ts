// Lo que se entiende de una meta escrita a mano. La plata queda como ahorro en pesos; sin cifra queda en cero y la app
// pregunta cuánto. Lo demás sigue como meta propia, con las veces solo si la persona las dijo.
import { SEMANAS, TIPOS, type ClaveTipo } from "./catalogo.ts";

const DINERO = /ahorr|\$|\bpesos\b|\bplata\b|\bdinero\b|\bmill[oó]n(es)?\b|\bdeudas?\b/i;
const SEMANAL = /(por|a la) semana|semanal/i;
const MOVERSE = /gimnasio|\bgym\b|correr|trotar|caminar|ejercicio|entrenar|\bbici|yoga|nadar/i;
const IDIOMA = /ingl[eé]s|franc[eé]s|portugu[eé]s|alem[aá]n|italiano|idioma/i;

/** La primera cifra escrita, con mil o millones. 0 si no hay. */
const cifra = (t: string) => {
  if (/\bmedio mill[oó]n\b/i.test(t)) return 500_000;
  if (/\bun mill[oó]n\b/i.test(t)) return 1_000_000;
  const m = /(\d{1,3}(?:[.,]\d{3})+(?!\d)|\d+(?:[.,]\d+)?)\s*(mill[oó]n(?:es)?\b|mil\b|k\b|m\b)?/i.exec(t);
  if (!m) return 0;
  const numero = /^\d{1,3}(?:[.,]\d{3})+$/.test(m[1]) ? Number(m[1].replace(/[.,]/g, "")) : Number(m[1].replace(",", "."));
  const unidad = (m[2] ?? "").toLowerCase();
  const n = numero * (unidad.startsWith("mill") || unidad === "m" ? 1_000_000 : unidad ? 1000 : 1);
  return Number.isFinite(n) && n <= 1e12 ? n : 0;
};

export const leerEscrita = (texto: string): { tipo: ClaveTipo; meta: number } => {
  const n = cifra(texto);
  // "Viajar en 2027" no es plata.
  const esAno = n >= 2026 && n <= 2035 && !DINERO.test(texto);
  if (DINERO.test(texto) || (n >= 10_000 && !/pasos|metros|palabras/i.test(texto))) return { tipo: "ahorro", meta: n };
  if (n && !esAno) {
    if (/\blibros?\b/i.test(texto)) return { tipo: "leer", meta: n };
    if (SEMANAL.test(texto) && n <= 100) {
      return { tipo: IDIOMA.test(texto) ? "idioma" : MOVERSE.test(texto) ? "ejercicio" : "propia", meta: n * SEMANAS };
    }
    // "Visitar 3 pueblos" son tres veces. Kilos, distancias y tiempos no.
    const esCuenta = Number.isInteger(n) && n <= 365 && !/kil|\bkg\b|\bkm\b|hora|minuto|\baños?\b|\bmes(es)?\b|d[ií]as?\b|%/i.test(texto);
    if (/\b(vez|veces)\b/i.test(texto) || esCuenta) return { tipo: "propia", meta: n };
  }
  return { tipo: "propia", meta: TIPOS.propia.opciones![1][1] };
};
