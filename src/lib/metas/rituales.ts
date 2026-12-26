// Rituales de fin de año, pedido por Pablo el 26 dic 2026. La persona elige los que va a hacer, suma los suyos y
// va marcando. Es gratis, se guarda solo en el navegador y la sección se ve hasta el 5 de enero.
import { limpiar } from "./estado.ts";

export const RITUALES_HASTA = "2027-01-05";
export const EL_31 = "2026-12-31";
export const hayRituales = (hoy: string) => hoy <= RITUALES_HASTA;
export const MAX_RITUALES = 30;

export interface Ritual { id: string; nombre: string; para: string }
export interface MiRitual { id: string; nombre: string; hecho: boolean }

// La lista. Para cargar otra basta cambiar estas líneas. El id no se cambia, con él se reconoce lo ya elegido.
export const RITUALES: Ritual[] = [
  { id: "uvas", nombre: "Las 12 uvas", para: "Un deseo con cada campanada" },
  { id: "lentejas", nombre: "Lentejas en el bolsillo", para: "Para que no falte nada" },
  { id: "amarillo", nombre: "Ropa interior amarilla", para: "Para la prosperidad y la alegría" },
  { id: "rojo", nombre: "Ropa interior roja", para: "Para el amor" },
  { id: "mesa", nombre: "Meterte debajo de la mesa", para: "Para encontrar pareja" },
  { id: "maleta", nombre: "Salir a caminar con la maleta", para: "Para viajar en el año" },
  { id: "billete", nombre: "Un billete en el zapato", para: "Para que rinda la plata" },
  { id: "barrer", nombre: "Barrer hacia la calle", para: "Para sacar lo que no quieres" },
  { id: "estrenar", nombre: "Estrenar algo", para: "Para empezar de nuevo" },
  { id: "deseos", nombre: "Escribir tus deseos", para: "En un papel que guardas" },
  { id: "gracias", nombre: "Agradecer lo vivido", para: "Di en voz alta lo bueno del año" },
  { id: "abrazo", nombre: "Abrazar a la medianoche", para: "A quienes tengas cerca" },
];

/** Lo guardado en el navegador, en la forma de la app y sin repetidos. */
export const misRituales = (x: unknown): MiRitual[] => {
  const vistos = new Set<string>();
  const lista: MiRitual[] = [];
  for (const r of Array.isArray(x) ? x : []) {
    const nombre = limpiar(r?.nombre, 40);
    const id = String(r?.id ?? "");
    const llave = nombre.toLowerCase();
    if (!id || nombre.length < 2 || vistos.has(llave)) continue;
    vistos.add(llave);
    lista.push({ id, nombre, hecho: r.hecho === true });
    if (lista.length === MAX_RITUALES) break;
  }
  return lista;
};

export const hechos = (lista: MiRitual[]) => lista.filter((r) => r.hecho).length;

/** Lo que se le dice a la persona sobre cómo va. Desde el 31 es el balance. */
export const comoVanRituales = (lista: MiRitual[], hoy: string) => {
  const n = hechos(lista);
  if (n === lista.length) return "Hiciste todos tus rituales!";
  if (hoy < EL_31) return `Llevas ${n} de ${lista.length}. Marca cada uno cuando lo hagas, el 31 ves cuáles te faltan.`;
  return `Hiciste ${n} de ${lista.length}. Marca los que te falten por anotar.`;
};
