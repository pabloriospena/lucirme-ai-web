// Meta semanal de la vista interna del camino (Web LuciRMe v2, Design System: nudges y cierre del camino).
// La meta es aplicar 1 paso por semana. La racha es suave: cuenta las semanas en que se cumplió la meta
// y no baja si una semana no se cumple (decisión de Pablo, 2 dic 2026). Solo usa fechas reales de lo aplicado.
// Las semanas van de lunes a domingo en hora de Colombia (UTC-5, sin horario de verano).

export const META_PASOS_POR_SEMANA = 1;

const DESFASE_COLOMBIA_MS = -5 * 60 * 60 * 1000;
const DIA_MS = 24 * 60 * 60 * 1000;

// Número de semana (lunes a domingo, hora de Colombia) como entero comparable.
export const semanaDe = (fecha: Date | string | number): number => {
  const local = new Date(new Date(fecha).getTime() + DESFASE_COLOMBIA_MS);
  const dia = Math.floor(local.getTime() / DIA_MS);
  // El 1 de enero de 1970 fue jueves: se mueve el origen al lunes anterior.
  return Math.floor((dia + 3) / 7);
};

export interface MetaSemanal {
  meta: number;
  aplicadosEstaSemana: number;
  cumplida: boolean;
  // Semanas en que se cumplió la meta. No baja si una semana no se cumple.
  semanasCumplidas: number;
}

export const calcularMeta = (fechasAplicado: (Date | string | number)[], ahora: Date = new Date()): MetaSemanal => {
  const porSemana = new Map<number, number>();
  for (const f of fechasAplicado) {
    const s = semanaDe(f);
    porSemana.set(s, (porSemana.get(s) ?? 0) + 1);
  }
  const actual = semanaDe(ahora);
  const aplicadosEstaSemana = porSemana.get(actual) ?? 0;
  const semanasCumplidas = [...porSemana.values()].filter((n) => n >= META_PASOS_POR_SEMANA).length;
  return { meta: META_PASOS_POR_SEMANA, aplicadosEstaSemana, cumplida: aplicadosEstaSemana >= META_PASOS_POR_SEMANA, semanasCumplidas };
};
