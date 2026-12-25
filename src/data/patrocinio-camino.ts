// Caminos patrocinados (Notion, Plan · Caminos patrocinados, 25 dic 2026). Precio y reglas de la semana.
// Solo se patrocinan los caminos nuevos publicados: en ellos todo lo de Premium es del camino y nada se vende aparte.
import { PUNTOS } from "../lib/avance.ts";

export const PATROCINIO_CAMINO = {
  montoCop: 50_000,
  dias: 7,
  /** Puntos por terminar el camino durante la semana patrocinada, en lugar de los de siempre. */
  puntos: 150,
  primeraSemana: "2027-01-04",
  semanasALaVista: 6,
  /** Días entre el último día para pagar y el lunes: con 3 se paga hasta el viernes y quedan dos días para bajarlo. */
  anticipacion: 3,
  maxFrase: 90,
  maxMarca: 40,
} as const;
export const PUNTOS_EXTRA_PATROCINIO = PATROCINIO_CAMINO.puntos - PUNTOS.camino;

export const RUTA_PATROCINAR_CAMINO = "/descubre/patrocinar/camino";
export const RUTA_PAGAR_CAMINO = "/descubre/pagar/camino";
export const RUTA_INFORME_CAMINO = "/descubre/patrocinar/informe";
export const API_PATROCINIO_CAMINO = "/api/patrocinio-camino";

export interface Marca { marca: string; frase: string; enlace: string; propia: boolean }

/** Las microSaaS propias del arranque, cada una con su camino. Caja90 no entra. */
export const PROPIAS: Record<string, Marca> = {
  "consulta-a-propuesta": { marca: "Propuesta Express", frase: "Convierte tus notas de voz o de WhatsApp en una propuesta lista para enviar.", enlace: "https://lucirme.com/propuesta-express", propia: true },
  "excel-con-ia": { marca: "Comparador de proveedores", frase: "Sube las cotizaciones de tus proveedores y compáralas en un Excel.", enlace: "https://lucirme.com/comparador-proveedores", propia: true },
  "asistente-documentos": { marca: "Comparopóliza", frase: "Compara cotizaciones de seguros en PDF y marca la letra pequeña.", enlace: "https://lucirme.com/comparopoliza", propia: true },
  "decisiones-diarias": { marca: "Arriendo al Día", frase: "Sube tu contrato de arriendo y mira fechas, canon y lo que conviene revisar.", enlace: "https://lucirme.com/arriendo-al-dia", propia: true },
};
export const MARCA_EJEMPLO: Marca = { marca: "Marca de ejemplo", frase: "Aquí va la frase de la marca.", enlace: "https://lucirme.com/", propia: false };

const DIA_MS = 24 * 60 * 60 * 1000;
const aFecha = (dia: string) => new Date(`${dia}T00:00:00Z`);
export const sumarDias = (dia: string, n: number) => new Date(aFecha(dia).getTime() + n * DIA_MS).toISOString().slice(0, 10);
/** El domingo en que termina la semana que empieza ese lunes. */
export const finDeSemana = (lunes: string) => sumarDias(lunes, PATROCINIO_CAMINO.dias - 1);
export const diaLargo = (dia: string) => new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", timeZone: "UTC" }).format(aFecha(dia));
export const textoSemana = (lunes: string) => `Del ${diaLargo(lunes)} al ${diaLargo(finDeSemana(lunes))}`;

/** Último día (fecha de Colombia) en que se puede pagar la semana de ese lunes. */
export const cierreDeSemana = (lunes: string) => sumarDias(lunes, -PATROCINIO_CAMINO.anticipacion);
/** Lo que la marca acepta antes de pagar. Sale también en las condiciones. */
export const MARCAS_EXCLUIDAS = "apuestas, préstamos, inversiones con ganancias prometidas ni contenido adulto";

/** Lunes que se pueden pedir hoy (fecha de Colombia, AAAA-MM-DD). */
export const semanasDisponibles = (hoy: string): string[] => {
  let d = sumarDias(hoy, PATROCINIO_CAMINO.anticipacion);
  while (aFecha(d).getUTCDay() !== 1) d = sumarDias(d, 1);
  if (d < PATROCINIO_CAMINO.primeraSemana) d = PATROCINIO_CAMINO.primeraSemana;
  return Array.from({ length: PATROCINIO_CAMINO.semanasALaVista }, (_, i) => sumarDias(d, i * 7));
};
