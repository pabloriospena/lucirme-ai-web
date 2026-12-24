// Laboratorios de camino. El texto se lee de contenido_pago y la ficha se guarda con los demás resultados de laboratorio.
import type { Db } from "./cuenta-datos.ts";

export type Bloque = { p: string } | { code: string } | { ul: string[] };
export interface LabCamino {
  titulo: string; camino: string; tienes: string; necesitas: string; entiende: string;
  material: Bloque[]; prueba: Bloque[]; revisa: Bloque[]; ajusta: Bloque[]; aprietos: Bloque[]; tuyo: Bloque[];
  entregable: string; ayuda: string; lista: string[];
}
export const CAMPOS_FICHA = [
  { clave: "hice", etiqueta: "Qué hice" },
  { clave: "comprobe", etiqueta: "Qué comprobé y cómo" },
  { clave: "corregi", etiqueta: "Qué corregí" },
  { clave: "pendiente", etiqueta: "Qué queda pendiente o no sé" },
] as const;
export type Ficha = Record<(typeof CAMPOS_FICHA)[number]["clave"], string>;

const clave = (camino: string) => `camino-${camino}`;

export const leerLabCamino = async (db: Db, camino: string): Promise<LabCamino | undefined> => {
  const [f] = await db`select secciones from contenido_pago where slug = ${"lab-" + camino} and publicado`;
  return (f?.secciones as LabCamino[] | undefined)?.[0];
};

/** La ficha limpia, o null si llega vacía. */
export const leerFicha = (cruda: unknown): Ficha | null => {
  const o = (cruda ?? {}) as Record<string, unknown>;
  const ficha = Object.fromEntries(CAMPOS_FICHA.map(({ clave }) => [clave, String(typeof o[clave] === "string" ? o[clave] : "").trim().slice(0, 2000)])) as Ficha;
  return Object.values(ficha).some(Boolean) ? ficha : null;
};

export const fichaDe = async (db: Db, usuarioId: string, camino: string): Promise<Ficha | undefined> => {
  const [f] = await db`select resultado from laboratorio_resultados where usuario_id = ${usuarioId} and lab = ${clave(camino)} order by creado_at desc limit 1`;
  return (f?.resultado as { ficha?: Ficha } | undefined)?.ficha;
};

/** Una ficha por persona y camino. Guardar otra vez la reemplaza. */
export const guardarFicha = async (db: Db, usuarioId: string, camino: string, titulo: string, ficha: Ficha) => {
  const cuerpo = JSON.stringify({ tipo: "ficha", ficha });
  const antes = await db`update laboratorio_resultados set resultado = ${cuerpo}::jsonb, titulo = ${titulo}, actualizado_at = now()
    where usuario_id = ${usuarioId} and lab = ${clave(camino)} returning id`;
  if (!antes.length) await db`insert into laboratorio_resultados (usuario_id, lab, titulo, resultado) values (${usuarioId}, ${clave(camino)}, ${titulo}, ${cuerpo}::jsonb)`;
};

export const laboratoriosHechos = async (db: Db, usuarioId: string) =>
  (await db`select count(distinct lab)::int as n from laboratorio_resultados where usuario_id = ${usuarioId} and lab like 'camino-%'`)[0].n as number;
