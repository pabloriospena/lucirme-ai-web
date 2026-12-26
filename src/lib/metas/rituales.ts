// Rituales de fin de año, pedido por Pablo el 26 dic 2026. La persona elige los que va a hacer, suma los suyos y
// va marcando. Es gratis, se guarda solo en el navegador y la sección se ve hasta el 5 de enero.
import { limpiar } from "./estado.ts";

export const RITUALES_HASTA = "2027-01-05";
export const EL_31 = "2026-12-31";
export const hayRituales = (hoy: string) => hoy <= RITUALES_HASTA;
export const MAX_RITUALES = 30;

export interface Ritual { id: string; nombre: string; para: string; cuidado?: string }
export interface MiRitual { id: string; nombre: string; hecho: boolean }

// La lista de product, en el prototipo y en Notion (26 dic 2026). Para cambiarla basta editar estas líneas. El id no se
// cambia, con él se reconoce lo ya elegido.
export const RITUALES: Ritual[] = [
  { id: "uvas", nombre: "Comer las doce uvas", para: "Un deseo por cada mes.", cuidado: "Sin afán. A los niños se les dan cortadas a lo largo." },
  { id: "amarillos", nombre: "Ropa interior amarilla", para: "Para la prosperidad." },
  { id: "rojos", nombre: "Ropa interior roja", para: "Para el amor." },
  { id: "lentejas", nombre: "Lentejas en el bolsillo", para: "Para la abundancia." },
  { id: "maleta", nombre: "Dar la vuelta con la maleta", para: "Para viajar.", cuidado: "Sal en compañía y lejos de la pólvora." },
  { id: "mesa", nombre: "Meterte debajo de la mesa", para: "Para encontrar pareja o cuidar la que tienes." },
  { id: "viejo", nombre: "Quemar el año viejo", para: "Para dejar atrás lo que ya pasó.", cuidado: "Solo donde esté permitido, sin pólvora y lejos de casas y cables." },
  { id: "papas", nombre: "Las tres papas bajo la cama", para: "Una pelada, una a medias y una entera. Sacas una sin mirar." },
  { id: "billete", nombre: "Un billete en el zapato", para: "Para que no falte el dinero." },
  { id: "soltar", nombre: "Escribir lo que quieres soltar", para: "Lo escribes y rompes el papel." },
  { id: "gracias", nombre: "Dar las gracias por el año", para: "Por algo bueno que te dejó." },
  { id: "abrazo", nombre: "Abrazar a los tuyos a medianoche", para: "Para empezar el año en compañía." },
  { id: "estrenar", nombre: "Estrenar una prenda", para: "Para recibir el año como nuevo." },
  { id: "casa", nombre: "Limpiar y ordenar la casa", para: "Para recibir el año sin cosas de más." },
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

export const tituloRituales = (hoy: string) =>
  hoy > EL_31 ? "Así recibiste el año" : hoy === EL_31 ? "Hoy es 31. Marca los que vayas haciendo" : "Tus rituales para el 31";

/** Cuántos faltan. */
export const comoVanRituales = (lista: MiRitual[]) => {
  const faltan = lista.length - hechos(lista);
  if (faltan === lista.length) return "Marca cada uno cuando lo hagas";
  return !faltan ? "Lista completa" : faltan === 1 ? "Te falta uno" : `Te faltan ${faltan}`;
};

/** El texto que acompaña la imagen. */
export const textoRituales = (lista: MiRitual[]) => {
  const ya = lista.filter((r) => r.hecho);
  return (ya.length ? `Ya hice ${ya.length} de ${lista.length} rituales de fin de año. ${ya.map((r) => r.nombre).join(", ")}`
    : `Estos son mis rituales de fin de año. ${lista.map((r) => r.nombre).join(", ")}`) + ". Arma los tuyos.";
};

// El aviso del 31 a las 6 de la tarde, con la lista.
const AVISO = "Mis rituales de fin de año";
const cuerpo = (lista: MiRitual[]) => `${lista.map((r) => r.nombre).join(", ")}.`;
export const urlAvisoRituales = (lista: MiRitual[]) =>
  `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(AVISO)}&dates=20261231T180000/20261231T190000&ctz=America/Bogota&details=${encodeURIComponent(cuerpo(lista))}`;
export const archivoAvisoRituales = (lista: MiRitual[], sello: string) => {
  const e = (v: string) => v.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//LuciRMe AI//Metas y propositos//ES", "BEGIN:VEVENT",
    "UID:rituales-2026@metas", `DTSTAMP:${sello}`, "DTSTART:20261231T180000", "DURATION:PT1H", `SUMMARY:${e(AVISO)}`, `DESCRIPTION:${e(cuerpo(lista))}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${e(AVISO)}`, "TRIGGER:PT0M", "END:VALARM", "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");
};
