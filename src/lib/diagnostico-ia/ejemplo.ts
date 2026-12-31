// Equipo de ejemplo de la portada y del informe de muestra. Las respuestas son inventadas, con una semilla fija.
import { armarInforme, type Respuesta } from "./calculo.ts";

export const INVITADOS_EJEMPLO = 46;

const semilla = (s: number) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const ola = (s: number, cuantos: Record<string, number>, sube: number): Respuesta[] => {
  const azar = semilla(s);
  // Promedios por área para frecuencia, uso, contexto, revisión y datos.
  const base: Record<string, number[]> = {
    ven: [1.9, 1.5, 1.4, 1.3, 1.0], mkt: [2.6, 2.3, 2.1, 1.7, 1.5], ope: [1.1, 0.9, 0.9, 1.2, 0.8],
    fin: [1.5, 1.2, 1.3, 2.2, 1.9], ser: [2.0, 1.7, 1.4, 1.2, 1.1], tal: [1.6, 1.5, 1.4, 1.6, 1.8],
  };
  const probCrit = [0.82, 0.19, 0.34, 0.08, 0.24];
  const nota = (m: number) => Math.max(0, Math.min(3, Math.round(m + (azar() - 0.5) * 1.6)));
  const pesado = (w: number[]) => {
    let r = azar(), i = 0;
    while (i < w.length - 1 && r > w[i]) { r -= w[i]; i++; }
    return i;
  };
  const tareas: Record<string, number[]> = { ven: [0.55, 0.3, 0.1, 0.05], mkt: [0.6, 0.2, 0.15, 0.05], ope: [0.25, 0.55, 0.15, 0.05], fin: [0.2, 0.6, 0.15, 0.05], ser: [0.65, 0.2, 0.1, 0.05], tal: [0.5, 0.2, 0.25, 0.05] };
  return Object.entries(cuantos).flatMap(([area, n]) => Array.from({ length: n }, () => {
    const m = base[area];
    const propio = (azar() - 0.5) * 2.6;
    const r: Respuesta = {
      area,
      freq: nota(m[0] + sube + propio), use: nota(m[1] + sube + propio), ctx: nota(m[2] + sube + propio),
      check: nota(m[3] + sube + propio * 0.7), data: nota(m[4] + 0.3 + sube + propio * 0.5),
      task: pesado(tareas[area]), hours: pesado([0.12, 0.38, 0.36, 0.14]), block: pesado([0.3, 0.38, 0.2, 0.12]),
      crit: [], practiced: true, theme: 0,
    };
    r.crit = probCrit.map((p) => azar() < p + sube * 0.25 + (r.ctx - 1.4) * 0.06);
    r.theme = area === "ven" ? pesado([0.6, 0.15, 0.15, 0.05, 0.05]) : area === "ope" ? pesado([0.05, 0.5, 0.05, 0.3, 0.1]) : area === "ser" ? pesado([0.05, 0.1, 0.7, 0.05, 0.1]) : pesado([0.15, 0.35, 0.15, 0.2, 0.15]);
    return r;
  }));
};

const ANTES = ola(11, { ven: 10, ope: 9, ser: 6, mkt: 4, fin: 3, tal: 2 }, -0.3);
const AHORA = ola(29, { ven: 11, ope: 9, ser: 7, mkt: 5, fin: 4, tal: 2 }, 0.15);

export const informeEjemplo = (num: 1 | 2 = 2) =>
  num === 1 ? armarInforme(ANTES, { invitados: INVITADOS_EJEMPLO }) : armarInforme(AHORA, { invitados: INVITADOS_EJEMPLO, anterior: ANTES });
