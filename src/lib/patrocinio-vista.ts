// Qué patrocinio muestra una página. Lee la base como mucho cada 30 segundos y, sin tabla o sin base, no hay ninguno.
// En vista previa, ?patrocinio=muestra, fin o despues enseña cada momento con datos de ejemplo, sin leer ni guardar.
import { hayBaseDeDatos, sql } from "./db.ts";
import { hoyColombia } from "./avance.ts";
import { recientes, semanasOcupadas, vigente, type Patrocinio } from "./patrocinio-camino.ts";
import { enVistaPrevia } from "../data/en-venta.ts";
import { nuevoVisible } from "../data/caminos-nuevos.ts";
import {
  API_PATROCINIO_CAMINO, finDeSemana, MARCA_EJEMPLO, PATROCINIO_CAMINO, PROPIAS, semanasDisponibles, type Marca,
} from "../data/patrocinio-camino.ts";

export interface VistaPatrocinio extends Marca {
  camino: string; semana: string; hasta: string; activo: boolean; muestra: "" | "muestra" | "fin" | "despues";
  /** Enlace de la marca. El real pasa por la API, que suma el clic. */
  ir: string;
}

// Se guarda la promesa, no el resultado: una lista con decenas de tarjetas hace una sola consulta.
let guardado: { hasta: number; hoy: string; filas: Promise<Patrocinio[]> } | undefined;

const leer = async (): Promise<{ hoy: string; filas: Patrocinio[] }> => {
  const hoy = hoyColombia();
  if (!guardado || guardado.hoy !== hoy || guardado.hasta < Date.now()) {
    const filas = hayBaseDeDatos()
      ? recientes(sql(), hoy).catch((e) => (console.warn("No se pudieron leer los patrocinios", e), []))
      : Promise.resolve([]);
    guardado = { hasta: Date.now() + 30_000, hoy, filas };
  }
  return { hoy, filas: await guardado.filas };
};

export const muestraDe = (url: URL): VistaPatrocinio["muestra"] => {
  const v = url.searchParams.get("patrocinio");
  return enVistaPrevia() && (v === "muestra" || v === "fin" || v === "despues") ? v : "";
};

export const patrocinioDe = async (camino: string, url?: URL): Promise<VistaPatrocinio | undefined> => {
  if (!nuevoVisible(camino)) return undefined;
  const muestra = url ? muestraDe(url) : "";
  if (muestra) {
    const marca = PROPIAS[camino] ?? MARCA_EJEMPLO;
    const semana = PATROCINIO_CAMINO.primeraSemana;
    return { ...marca, camino, semana, hasta: finDeSemana(semana), activo: muestra !== "despues", muestra, ir: marca.enlace };
  }
  const { hoy, filas } = await leer();
  const p = filas.find((x) => x.camino === camino && vigente(x, hoy))
    ?? filas.find((x) => x.camino === camino && finDeSemana(x.semana) < hoy && finDeSemana(x.semana) >= hoyColombia(new Date(Date.now() - 7 * 86_400_000)));
  if (!p) return undefined;
  return {
    marca: p.marca, frase: p.frase, enlace: p.enlace, propia: p.propia, camino, semana: p.semana, hasta: finDeSemana(p.semana),
    activo: vigente(p, hoy), muestra: "", ir: `${API_PATROCINIO_CAMINO}?ir=${p.id}`,
  };
};

let apartadas: { hasta: number; semanas: Set<string> } | undefined;
/** El primer lunes libre para ese camino, o undefined si no queda ninguno a la vista. */
export const proximaSemanaLibre = async (camino: string): Promise<string | undefined> => {
  if (!apartadas || apartadas.hasta < Date.now()) {
    let semanas = new Set<string>();
    if (hayBaseDeDatos()) {
      try { semanas = await semanasOcupadas(sql()); } catch (e) { console.warn("No se pudieron leer las semanas apartadas", e); }
    }
    apartadas = { hasta: Date.now() + 30_000, semanas };
  }
  return semanasDisponibles(hoyColombia()).find((s) => !apartadas!.semanas.has(`${camino} ${s}`));
};
