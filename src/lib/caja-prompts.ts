// Mi caja de prompts (28 dic 2026): los prompts que la persona llenó quedan en Mi cuenta. Solo los prompts gratis
// de los caminos, que viven en el código. Recibe la conexión como parámetro para poder probarse con una base local.
import { nuevosVisibles, urlPasoNuevo } from "../data/caminos-nuevos.ts";
import { PASOS_PRESENTACIONES, urlPasoPresentaciones } from "../data/presentaciones-camino.ts";
import { PASOS_IMAGENES, urlPasoImagenes } from "../data/imagenes-camino.ts";
import { PASOS_INFORMACION, urlPasoInformacion } from "../data/informacion-camino.ts";
import { PASOS_CARRERA, urlPasoCarrera } from "../data/carrera-camino.ts";
import { PASOS_WEB, urlPasoWeb } from "../data/web-camino.ts";
import type { PasoGuiadoDatos } from "../data/paso-guiado.ts";
import { huecosDe } from "./prompt-listo.ts";
import type { Db } from "./cuenta-datos.ts";

export const MAXIMO_EN_CAJA = 30;

export interface PromptDeCamino { id: string; texto: string; camino: string; numero: number; paso: string; url: string }

const de = (camino: string, pasos: PasoGuiadoDatos[], url: (n: number) => string): PromptDeCamino[] =>
  pasos.flatMap((p) => p.secciones.flatMap((s) => (s.prompt ? [{ id: s.prompt.id, texto: s.prompt.texto, camino, numero: p.numero, paso: p.titulo, url: url(p.numero) }] : [])));

export const promptsDeCaminos = (): PromptDeCamino[] => [
  ...nuevosVisibles().flatMap((c) => de(c.titulo, c.pasos, (n) => urlPasoNuevo(c.slug, n))),
  ...de("Presentaciones", PASOS_PRESENTACIONES, urlPasoPresentaciones),
  ...de("Imágenes y videos", PASOS_IMAGENES, urlPasoImagenes),
  ...de("Información y síntesis", PASOS_INFORMACION, urlPasoInformacion),
  ...de("Carrera profesional", PASOS_CARRERA, urlPasoCarrera),
  ...de("Web", PASOS_WEB, urlPasoWeb),
];

/** Solo los huecos que el prompt tiene, con texto y con tope de largo. */
export const limpiarValores = (texto: string, v: unknown): Record<string, string> => {
  if (!v || typeof v !== "object") return {};
  const limpio: Record<string, string> = {};
  for (const h of huecosDe(texto)) {
    const x = (v as Record<string, unknown>)[h.clave];
    if (typeof x === "string" && x.trim()) limpio[h.clave] = x.trim().slice(0, h.largo ? 2000 : 200);
  }
  return limpio;
};

/** Sin la tabla (db/044) la web sigue igual, sin caja. */
export const hayCaja = async (db: Db) => (await db`select to_regclass('caja_prompts') is not null as hay`)[0]?.hay === true;

export const guardarEnCaja = async (db: Db, usuario: string, promptId: unknown, valores: unknown) => {
  const p = promptsDeCaminos().find((x) => x.id === promptId);
  if (!p) return false;
  const limpio = limpiarValores(p.texto, valores);
  if (!Object.keys(limpio).length) return false;
  await db`
    insert into caja_prompts (usuario_id, prompt_id, valores) values (${usuario}, ${p.id}, ${JSON.stringify(limpio)}::jsonb)
    on conflict (usuario_id, prompt_id) do update set valores = excluded.valores, actualizado_at = now()`;
  return true;
};

export const quitarDeCaja = async (db: Db, clerkUserId: string, promptId: string) => {
  await db`delete from caja_prompts where prompt_id = ${promptId} and usuario_id in (select id from usuarios where clerk_user_id = ${clerkUserId})`;
};

export const leerCaja = async (db: Db, clerkUserId: string) => {
  if (!(await hayCaja(db))) return [];
  const filas = await db`
    select c.prompt_id, c.valores from caja_prompts c join usuarios u on u.id = c.usuario_id
    where u.clerk_user_id = ${clerkUserId} order by c.actualizado_at desc limit ${MAXIMO_EN_CAJA}`;
  const todos = new Map(promptsDeCaminos().map((p) => [p.id, p]));
  return filas.flatMap((f) => {
    const p = todos.get(f.prompt_id as string);
    return p ? [{ ...p, valores: f.valores as Record<string, string> }] : [];
  });
};
