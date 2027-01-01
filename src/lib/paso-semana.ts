// Tu paso de la semana (1 ene 2027, Notion, Product · Plan para crecer en usuarios y engagement).
// El siguiente paso sin hacer del camino en el que va la persona. Sin cuenta sale de lo que recuerda su navegador.
// Sin imports de servidor: lo usa el navegador.

/** Los pasos que la persona marcó en este navegador, con el día. */
export const CLAVE_HECHOS = "lucirme-pasos-hechos";
/** El camino de la meta que eligió en la puerta. */
export const CLAVE_META = "lucirme-meta-camino";
export const AVISO_HECHO = "Paso hecho. El siguiente queda listo aquí.";

export interface PasoSemana { s: string; t: string; u: string; c?: string }
export interface CaminoSemana { s: string; t: string; p: PasoSemana[] }

export interface Memoria {
  /** slug del paso → día en que se marcó (AAAA-MM-DD). */
  hechos: Record<string, string>;
  /** Pasos aplicados en la cuenta. */
  aplicados?: string[];
  /** Ruta del último paso abierto. */
  ultimo?: string;
  /** Camino de la meta elegida. */
  meta?: string;
  hoy: string;
}

const ruta = (url: string) => url.split(/[?#]/)[0].replace(/(.)\/+$/, "$1");
const dias = (dia: string, hoy: string) => (Date.parse(hoy) - Date.parse(dia)) / 86_400_000;

export const pasoDeLaSemana = (caminos: CaminoSemana[], m: Memoria) => {
  const hecho = new Set([...Object.keys(m.hechos), ...(m.aplicados ?? [])]);
  const abierto = m.ultimo ? ruta(m.ultimo) : "";
  const delUltimo = caminos.find((c) => c.p.some((p) => ruta(p.u) === abierto || (p.c && ruta(p.c) === abierto)));
  // Caminos con algo marcado en este navegador, del más reciente al más viejo.
  const ultimoDia = (c: CaminoSemana) => c.p.map((p) => m.hechos[p.s] ?? "").sort().at(-1) ?? "";
  const marcados = caminos.filter(ultimoDia).sort((a, b) => ultimoDia(b).localeCompare(ultimoDia(a)));
  const candidatos = [delUltimo, ...marcados, caminos.find((c) => c.s === m.meta)];
  for (const camino of candidatos) {
    if (!camino) continue;
    const i = camino.p.findIndex((p) => !hecho.has(p.s));
    if (i < 0) continue;
    return { camino, paso: camino.p[i], numero: i + 1, total: camino.p.length, reciente: hayReciente(camino, m) };
  }
  return undefined;
};

/** Si marcó un paso de ese camino en los últimos 7 días. */
export const hayReciente = (camino: CaminoSemana, m: Pick<Memoria, "hechos" | "hoy">) =>
  camino.p.some((p) => m.hechos[p.s] && dias(m.hechos[p.s], m.hoy) < 7);
