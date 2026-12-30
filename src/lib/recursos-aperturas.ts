// Lo más abierto de /recursos. Cuenta cuántas veces se abre cada recurso, una por dirección y por día, en los
// últimos 30 días. La tabla es db/041_recursos_aperturas.sql. Mientras no haya cinco recursos con tres aperturas,
// se muestra la foto de las visitas reales de PostHog del 26 nov al 26 dic 2026, sin contar al equipo.
import { hayBaseDeDatos, sql } from "./db.ts";
import { contar } from "./limite.ts";

export const BASE = ["/recursos/atajos-ia", "/recursos/guia-notebooklm", "/recursos/guia-deepresearch", "/recursos/prompts", "/camino/carrera-profesional"];
const CUANTOS = 5;
const MINIMO = 3;

/** La dirección de catálogo que cuenta para una página. Un paso cuenta para su camino. */
export const recursoDe = (pathname: string): string | undefined =>
  /^(\/camino\/[a-z0-9-]+|\/ruta-(?:claude|evidencia|product|web))(?:\/|$)/.exec(pathname)?.[1]
  ?? /^(\/(?:recursos|laboratorios)\/[a-z0-9-]+|\/(?:comparador-proveedores|propuesta-express|arriendo-al-dia|metas|al-peso|san-valentin|dia-de-la-madre|dia-del-padre|amigo-secreto|amigo-secreto-navidad|kit-campana|nomina-2027))\/?$/.exec(pathname)?.[1];

/** Las cinco direcciones que se muestran, entre las que existen en el catálogo. */
export function ordenarAperturas(aperturas: Record<string, number>, existen: Set<string>): string[] {
  const vivas = Object.entries(aperturas)
    .filter(([url, n]) => existen.has(url) && n >= MINIMO)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([url]) => url);
  return (vivas.length >= CUANTOS ? vivas : BASE.filter((url) => existen.has(url))).slice(0, CUANTOS);
}

const CADA = 5 * 60 * 1000;
let guardado: { hasta: number; valor: Record<string, number> } | undefined;

export async function leerAperturas(): Promise<Record<string, number>> {
  if (guardado && guardado.hasta > Date.now()) return guardado.valor;
  let valor: Record<string, number> = {};
  if (hayBaseDeDatos()) {
    try {
      const filas = await sql()`select recurso, sum(n)::int as n from recursos_aperturas
        where dia > (now() at time zone 'America/Bogota')::date - 30 group by recurso`;
      valor = Object.fromEntries(filas.map((f) => [f.recurso as string, f.n as number]));
    } catch {
      console.warn("recursos: sin aperturas, queda la lista de base");
    }
  }
  guardado = { hasta: Date.now() + CADA, valor };
  return valor;
}

/** Solo cuenta una página que una persona abrió en su navegador y que sí cargó. Nunca tumba la página. */
export async function anotarApertura(request: Request, status: number, interno: boolean, ip: string): Promise<void> {
  if (interno || status !== 200 || request.method !== "GET" || request.headers.get("sec-fetch-dest") !== "document") return;
  const recurso = recursoDe(new URL(request.url).pathname);
  if (!recurso || !hayBaseDeDatos()) return;
  try {
    // La dirección solo sirve para el límite en memoria o Redis. A la base no llega ningún dato de la persona.
    if ((await contar(`abre:${recurso}:${ip}`, 86400)) !== 1) return;
    await sql()`insert into recursos_aperturas (recurso, n) values (${recurso}, 1)
      on conflict (recurso, dia) do update set n = recursos_aperturas.n + 1`;
  } catch {
    console.warn("recursos: no se anotó la apertura");
  }
}
