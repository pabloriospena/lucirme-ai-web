// Amigo secreto: valida el grupo y reparte. Nadie se saca a sí mismo ni a quien esté en la lista de los que no se regalan.
import { randomInt } from "node:crypto";
import { corto } from "./tarjeta.ts";

export const MIN_PERSONAS = 3;
export const MAX_PERSONAS = 30;

export interface Grupo { grupo: string; de: string; presupuesto: string; fecha: string; nombres: string[]; vetos: [number, number][] }

const igual = (x: string) => x.toLocaleLowerCase("es").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();

export const validarGrupo = (d: any): Grupo | string => {
  const grupo = corto(d?.grupo, 60);
  const de = corto(d?.de, 40);
  const nombres = String(d?.personas ?? "").split(/\r?\n/).map((x) => corto(x, 30)).filter(Boolean);
  if (!grupo) return "Ponle un nombre al grupo.";
  if (!de) return "Escribe tu nombre.";
  if (nombres.length < MIN_PERSONAS) return `Escribe al menos ${MIN_PERSONAS} personas, una por línea.`;
  if (nombres.length > MAX_PERSONAS) return `Máximo ${MAX_PERSONAS} personas.`;
  const claves = nombres.map(igual);
  if (new Set(claves).size !== claves.length) return "Hay un nombre repetido. Pon el apellido o una inicial para distinguirlos.";
  const vetos: [number, number][] = [];
  for (const linea of String(d?.vetos ?? "").split(/\r?\n/).map((x) => x.trim()).filter(Boolean).slice(0, 60)) {
    const par = linea.split(/\s*,\s*|\s+y\s+/i).map(igual).filter(Boolean);
    const [a, b] = par.map((x) => claves.indexOf(x));
    if (par.length !== 2 || a < 0 || b < 0 || a === b) return `No entendimos «${linea.slice(0, 60)}». Escribe dos nombres de la lista separados por coma.`;
    vetos.push([a, b]);
  }
  const fecha = /^20\d\d-\d\d-\d\d$/.test(String(d?.fecha ?? "")) ? String(d.fecha) : "";
  return { grupo, de, presupuesto: corto(d?.presupuesto, 40), fecha, nombres, vetos };
};

const barajar = <T,>(x: T[]) => {
  const a = [...x];
  for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

/** Devuelve a quién le regala cada persona, o null si con esas restricciones no se puede. */
export const sortear = (n: number, vetos: [number, number][] = []): number[] | null => {
  const no = new Set(vetos.flatMap(([a, b]) => [`${a}-${b}`, `${b}-${a}`]));
  const puede = Array.from({ length: n }, (_, a) => Array.from({ length: n }, (_, b) => b).filter((b) => a !== b && !no.has(`${a}-${b}`)));
  // Primero quien tiene menos opciones. El tope de pasos evita que una lista imposible deje el servidor pensando.
  const orden = barajar(Array.from({ length: n }, (_, i) => i)).sort((x, y) => puede[x].length - puede[y].length);
  const da = new Array<number>(n).fill(-1);
  const tomado = new Array<boolean>(n).fill(false);
  let pasos = 0;
  const probar = (i: number): boolean => {
    if (i === n) return true;
    const quien = orden[i];
    for (const b of barajar(puede[quien])) {
      if (tomado[b] || ++pasos > 50_000) continue;
      da[quien] = b;
      tomado[b] = true;
      if (probar(i + 1)) return true;
      tomado[b] = false;
    }
    return false;
  };
  return probar(0) ? da : null;
};
