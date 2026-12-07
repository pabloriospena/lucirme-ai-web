// Racha diaria y puntos (Design System, Avance fácil y rápido, 7 dic 2026). Reemplaza la meta semanal.
// Un día cuenta si la persona aplica un paso o vuelve a usar un prompt. Un día libre por semana (lunes a domingo),
// aplicado solo al primer día que falte: protege la racha pero no la suma. El día es el de Colombia para todos.
// La racha y el día libre se calculan; solo se guardan los logros (tabla avance_eventos, db/008).

export const PUNTOS = { paso: 10, prompt: 5, camino: 50 } as const;
export type TipoEvento = keyof typeof PUNTOS;

const DESFASE_COLOMBIA_MS = -5 * 60 * 60 * 1000;
const DIA_MS = 24 * 60 * 60 * 1000;

// Día como entero (días desde 1970) y como texto AAAA-MM-DD, en hora de Colombia.
const numeroDeDia = (dia: string) => Math.floor(Date.parse(`${dia}T00:00:00Z`) / DIA_MS);
export const hoyColombia = (ahora: Date = new Date()) => new Date(ahora.getTime() + DESFASE_COLOMBIA_MS).toISOString().slice(0, 10);
// El 1 de enero de 1970 fue jueves: se mueve el origen al lunes anterior.
const semana = (d: number) => Math.floor((d + 3) / 7);

export type DiaSemana = "hecho" | "libre" | "pendiente";

export interface Avance {
  racha: number;
  puntos: number;
  hoyCuenta: boolean;
  promptHoy: boolean;
  // Lunes a domingo de la semana en curso.
  dias: DiaSemana[];
}

export const calcularAvance = (eventos: { dia: string; puntos: number; tipo: string; cuentaRacha: boolean }[], ahora: Date = new Date()): Avance => {
  const hoyTexto = hoyColombia(ahora);
  const hoy = numeroDeDia(hoyTexto);
  const activos = new Set(eventos.filter((e) => e.cuentaRacha).map((e) => numeroDeDia(e.dia)));
  const libres = new Set<number>();
  const semanasConLibre = new Set<number>();
  let racha = 0;
  for (let d = activos.size ? Math.min(...activos) : hoy; d <= hoy; d++) {
    if (activos.has(d)) racha++;
    else if (d === hoy) break; // Hoy todavía puede contar.
    else if (racha > 0 && !semanasConLibre.has(semana(d))) {
      libres.add(d);
      semanasConLibre.add(semana(d));
    } else racha = 0;
  }
  const lunes = semana(hoy) * 7 - 3;
  return {
    racha,
    puntos: eventos.reduce((n, e) => n + e.puntos, 0),
    hoyCuenta: activos.has(hoy),
    promptHoy: eventos.some((e) => e.tipo === "prompt" && e.dia === hoyTexto),
    dias: Array.from({ length: 7 }, (_, i) => (activos.has(lunes + i) ? "hecho" : libres.has(lunes + i) ? "libre" : "pendiente")),
  };
};
