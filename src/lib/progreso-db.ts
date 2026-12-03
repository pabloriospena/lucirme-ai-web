// Progreso de cada persona (Web LuciRMe v2, Fase 2). La identidad viene de Clerk; aquí solo se guarda
// qué contenidos tiene la persona y en qué estado. Los estados solo avanzan, nunca retroceden.
import { RECURSOS } from "../data/recursos.ts";
import { CAMINOS } from "../data/caminos.ts";
import { SLUGS_RUTA_CLAUDE } from "../data/ruta-claude.ts";
import { sql } from "./db.ts";

export const ESTADOS = ["desbloqueada", "abierta", "leida", "aplicada"] as const;
export type EstadoProgreso = (typeof ESTADOS)[number];
export const esEstado = (x: unknown): x is EstadoProgreso => (ESTADOS as readonly string[]).includes(x as string);

const TIPOS: Record<string, string> = { Camino: "ruta", Guía: "guia", Herramienta: "herramienta", Clase: "clase", Prompts: "guia" };

// Solo se guarda progreso de contenidos que existen en recursos.ts o en los pasos de los caminos.
export const contenidoValido = (slug: string) => {
  const r = RECURSOS.find((x) => x.slug === slug);
  if (r) return { slug, tipo: TIPOS[r.formato] ?? "guia", tema: r.tema ?? null };
  // Pasos de la Ruta Claude, que tiene su propia página y no vive en recursos.ts.
  if (SLUGS_RUTA_CLAUDE.includes(slug)) return { slug, tipo: "ruta", tema: null };
  for (const c of CAMINOS) {
    const p = c.pasos.find((x) => x.slug === slug);
    if (p) return { slug, tipo: TIPOS[p.tipo] ?? "guia", tema: null };
  }
  return undefined;
};

export interface DatosPersona {
  clerkUserId: string;
  email: string;
}

const usuarioId = async (p: DatosPersona): Promise<string> => {
  const db = sql();
  const filas = await db`
    insert into usuarios (clerk_user_id, email) values (${p.clerkUserId}, ${p.email})
    on conflict (clerk_user_id) do update set email = excluded.email
    returning id`;
  return filas[0].id as string;
};

export const leerProgreso = async (p: DatosPersona): Promise<Record<string, EstadoProgreso>> => {
  const db = sql();
  const id = await usuarioId(p);
  const filas = await db`select contenido_slug, estado from progreso where usuario_id = ${id}`;
  return Object.fromEntries(filas.map((f) => [f.contenido_slug as string, f.estado as EstadoProgreso]));
};

export const guardarProgreso = async (p: DatosPersona, slug: string, estado: EstadoProgreso) => {
  const c = contenidoValido(slug);
  if (!c) return { ok: false as const, motivo: "contenido-desconocido" };
  const db = sql();
  const id = await usuarioId(p);
  await db`insert into contenidos (slug, tipo, tema) values (${c.slug}, ${c.tipo}, ${c.tema}) on conflict (slug) do nothing`;
  // El estado nuevo solo reemplaza al anterior si está más adelante.
  await db`
    insert into progreso (usuario_id, contenido_slug, estado) values (${id}, ${slug}, ${estado})
    on conflict (usuario_id, contenido_slug) do update set
      estado = case
        when array_position(array['desbloqueada','abierta','leida','aplicada'], excluded.estado)
           > array_position(array['desbloqueada','abierta','leida','aplicada'], progreso.estado)
        then excluded.estado else progreso.estado end,
      actualizado_at = now()`;
  return { ok: true as const };
};
