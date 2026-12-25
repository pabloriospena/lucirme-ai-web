// El orden de las opciones de Lucki sale de cuántas veces se tocan (Pablo, 25 dic 2026: por clics aunque sean pocos).
// Cuenta los últimos 30 días y se vuelve a leer cada 5 minutos. La tabla es db/038_lucki_toques.sql. Mientras no
// exista o no haya toques, queda el orden de TEMAS y ninguna opción dice que es lo más visto.
import { hayBaseDeDatos, sql } from "./db.ts";

/** Las opciones que se cuentan y se ordenan. Este es el orden cuando empatan. */
export const TEMAS = ["plata", "excel", "correo", "comparar", "pres", "claude", "carrera", "info"] as const;
export type Tema = (typeof TEMAS)[number];
export const esTema = (x: unknown): x is Tema => TEMAS.includes(x as Tema);

export interface Orden {
  orden: Tema[];
  /** Solo si una tiene más toques que todas las demás. */
  masVisto?: Tema;
}

export function ordenar(toques: Record<string, number>): Orden {
  const n = (t: Tema) => Number(toques[t]) || 0;
  const orden = [...TEMAS].sort((a, b) => n(b) - n(a));
  return { orden, ...(n(orden[0]) > n(orden[1]) ? { masVisto: orden[0] } : {}) };
}

const CADA = 5 * 60 * 1000;
let guardado: { hasta: number; valor: Orden } | undefined;

export async function ordenDeOpciones(): Promise<Orden> {
  if (guardado && guardado.hasta > Date.now()) return guardado.valor;
  let toques: Record<string, number> = {};
  if (hayBaseDeDatos()) {
    try {
      const filas = await sql()`select opcion, sum(n)::int as n from lucki_toques
        where dia > (now() at time zone 'America/Bogota')::date - 30 group by opcion`;
      toques = Object.fromEntries(filas.map((f) => [f.opcion as string, f.n as number]));
    } catch {
      console.warn("lucki: sin toques, queda el orden de siempre");
    }
  }
  guardado = { hasta: Date.now() + CADA, valor: ordenar(toques) };
  return guardado.valor;
}

export async function anotarToque(tema: Tema): Promise<void> {
  if (!hayBaseDeDatos()) return;
  try {
    await sql()`insert into lucki_toques (opcion, n) values (${tema}, 1)
      on conflict (opcion, dia) do update set n = lucki_toques.n + 1`;
  } catch {
    console.warn("lucki: no se anotó el toque");
  }
}
