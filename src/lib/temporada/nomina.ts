// Cuánto cuesta la nómina en 2026 y en 2027. Sin dependencias, lo usan el navegador y el servidor. Cifras:
// salario mínimo 2027, Decreto 1985 del 23 de diciembre de 2026; auxilio de transporte, Decreto 1986 de la misma fecha;
// recargo por descanso obligatorio, artículo 14 de la Ley 2466 de 2025; jornada de 42 horas, divisor de 210.
// Exoneración desde 2027, artículos 23 y 25 de la Ley 2646 de 2026: cubre hasta 3 mínimos y sobre el exceso hay tarifas propias.
// Las vacaciones no incluyen el descanso obligatorio trabajado (artículo 192 del Código Sustantivo del Trabajo).
export const CIFRAS = {
  2026: { minimo: 1_750_905, auxilio: 249_095 },
  2027: { minimo: 1_927_746, auxilio: 294_254 },
};
/** Inflación anual a noviembre de 2026, según los considerandos del Decreto 1985. Solo es el valor inicial del campo. */
export const INFLACION = 6.62;
export const HORAS_MES = 210;
export const MAX_GRUPOS = 6;

const APORTES = { pension: 0.12, arl: 0.00522, caja: 0.04 };
const EXONERABLES = { salud: 0.085, icbf: 0.03, sena: 0.02 };
/** Desde 2027, lo que paga una empresa exonerada sobre lo que pase de 3 mínimos. */
const EXCESO_2027 = { salud: 0.15, icbf: 0.05, sena: 0.03 };
const suma = (t: Record<string, number>) => Object.values(t).reduce((a, b) => a + b, 0);
const PRESTACIONES = { prima: 0.0833, cesantias: 0.0833, intereses: 0.01 };
const VACACIONES = 0.0417;

export interface Grupo { personas: number; salario: number; alza: number; minimo: boolean }
export interface Nomina { grupos: Grupo[]; horas: number; exonerada: boolean }
export interface Costo { salarios: number; recargos: number; auxilio: number; prestaciones: number; aportes: number; total: number }

export interface Momento { clave: "hoy" | "enero" | "julio"; titulo: string; anio: 2026 | 2027; recargo: number }
export const MOMENTOS: Momento[] = [
  { clave: "hoy", titulo: "Hoy, diciembre de 2026", anio: 2026, recargo: 0.9 },
  { clave: "enero", titulo: "Enero a junio de 2027", anio: 2027, recargo: 0.9 },
  { clave: "julio", titulo: "Julio a diciembre de 2027", anio: 2027, recargo: 1 },
];

const entero = (x: unknown, max: number) => Math.min(max, Math.max(0, Math.round(Number(x) || 0)));

export const validarNomina = (d: any): Nomina | string => {
  const grupos: Grupo[] = [];
  const minimos = entero(d?.minimos, 5000);
  if (minimos) grupos.push({ personas: minimos, salario: CIFRAS[2026].minimo, alza: 0, minimo: true });
  for (const g of Array.isArray(d?.grupos) ? d.grupos.slice(0, MAX_GRUPOS) : []) {
    const personas = entero(g?.personas, 5000);
    const salario = entero(g?.salario, 500_000_000);
    if (!personas && !salario) continue;
    if (!personas || salario < CIFRAS[2026].minimo) return "En cada grupo escribe cuántas personas son y un sueldo mensual de al menos un mínimo de 2026.";
    grupos.push({ personas, salario, alza: Math.min(100, Math.max(0, Number(g?.alza) || 0)), minimo: false });
  }
  if (!grupos.length) return "Escribe al menos una persona en la nómina.";
  return { grupos, horas: entero(d?.horas, 100), exonerada: d?.exonerada !== false };
};

export const sueldo = (g: Grupo, anio: 2026 | 2027) =>
  anio === 2026 ? g.salario : g.minimo ? CIFRAS[2027].minimo : Math.max(CIFRAS[2027].minimo, Math.round(g.salario * (1 + g.alza / 100)));

/** Costo mensual de un grupo en un momento. */
export const costoGrupo = (g: Grupo, n: Nomina, m: Momento): Costo => {
  const { minimo, auxilio: aux } = CIFRAS[m.anio];
  const salario = sueldo(g, m.anio);
  const recargos = n.horas * (salario / HORAS_MES) * m.recargo;
  const devengado = salario + recargos;
  const auxilio = salario <= 2 * minimo ? aux : 0;
  const prestaciones = (devengado + auxilio) * (PRESTACIONES.prima + PRESTACIONES.cesantias + PRESTACIONES.intereses) + salario * VACACIONES;
  // Salud, ICBF y SENA. Hasta 2026 la exoneración cubre a quien gana menos de 10 mínimos. Desde 2027, hasta 3.
  const exonerables = !n.exonerada ? devengado * suma(EXONERABLES)
    : m.anio === 2026 ? (salario < 10 * minimo ? 0 : devengado * suma(EXONERABLES))
    : Math.max(0, devengado - 3 * minimo) * suma(EXCESO_2027);
  const aportes = devengado * (APORTES.pension + APORTES.arl + APORTES.caja) + exonerables;
  const por = (x: number) => Math.round(x * g.personas);
  const c = { salarios: por(salario), recargos: por(recargos), auxilio: por(auxilio), prestaciones: por(prestaciones), aportes: por(aportes) };
  return { ...c, total: c.salarios + c.recargos + c.auxilio + c.prestaciones + c.aportes };
};

export const costo = (n: Nomina, m: Momento): Costo =>
  n.grupos.map((g) => costoGrupo(g, n, m)).reduce((a, b) => ({
    salarios: a.salarios + b.salarios, recargos: a.recargos + b.recargos, auxilio: a.auxilio + b.auxilio,
    prestaciones: a.prestaciones + b.prestaciones, aportes: a.aportes + b.aportes, total: a.total + b.total,
  }));

export const resumen = (n: Nomina) => {
  const [hoy, enero, julio] = MOMENTOS.map((m) => costo(n, m));
  const anio = enero.total * 6 + julio.total * 6;
  return { hoy, enero, julio, anio, diferencia: anio - hoy.total * 12, personas: n.grupos.reduce((s, g) => s + g.personas, 0) };
};

export const pesos = (x: number) => `$${Math.round(x).toLocaleString("es-CO")}`;
