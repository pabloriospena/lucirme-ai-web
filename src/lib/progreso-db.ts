// Progreso de cada persona (Web LuciRMe v2, Fase 2). La identidad viene de Clerk; aquí solo se guarda
// qué contenidos tiene la persona y en qué estado. Los estados solo avanzan, nunca retroceden.
import { RECURSOS } from "../data/recursos.ts";
import { CAMINOS, pasosGratis } from "../data/caminos.ts";
import { caminosConAvance, nuevosComoCaminos, pasoGratisNuevo } from "../data/caminos-45.ts";
import { SLUGS_RUTA_CLAUDE } from "../data/ruta-claude.ts";
import { sql } from "./db.ts";
import type { Db } from "./cuenta-datos.ts";
import { impulsorDeReferido } from "./impulsores.ts";
import { comprasDeCuentaNueva } from "./pagos/cuenta-nueva.ts";
import { hoyColombia, PUNTOS, type TipoEvento } from "./avance.ts";
import { aliadoDe, revisarInvitaciones } from "./atipicos.ts";
import { hayPuntosRedes } from "./puntos.ts";
import { capturar } from "./medicion.ts";
import { sincronizarCamino, slugEvidencia } from "./mailerlite-camino.ts";
import { RUTA_EVIDENCIA_DATA } from "../data/ruta-evidencia.ts";
import { anotarCifra, patrocinioVigente, premiarCaminoPatrocinado } from "./patrocinio-camino.ts";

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
  // Pasos del camino Evidencia (10 dic 2026): guardan avance como Claude, para el correo del camino.
  if (RUTA_EVIDENCIA_DATA.some((x) => slugEvidencia(x.numero) === slug)) return { slug, tipo: "ruta", tema: null };
  for (const c of CAMINOS) {
    const p = c.pasos.find((x) => x.slug === slug);
    if (p) return { slug, tipo: TIPOS[p.tipo] ?? "guia", tema: null };
  }
  // Pasos gratis de los caminos nuevos (24 dic 2026).
  if (pasoGratisNuevo(slug)) return { slug, tipo: "guia", tema: null };
  return undefined;
};

// Un paso de Premium de un camino nuevo guarda avance solo mientras su camino está patrocinado.
const pasoPatrocinado = async (db: ReturnType<typeof sql>, slug: string) => {
  const c = nuevosComoCaminos().find((x) => x.pasos.some((p) => p.slug === slug && p.soloPremium));
  return c && (await patrocinioVigente(db, c.slug)) ? { slug, tipo: "guia", tema: null } : undefined;
};

export interface DatosPersona {
  clerkUserId: string;
  email: string;
}

export const usuarioId = async (p: DatosPersona): Promise<string> => {
  const db = sql();
  const filas = await db`
    insert into usuarios (clerk_user_id, email) values (${p.clerkUserId}, ${p.email})
    on conflict (clerk_user_id) do update set email = excluded.email
    returning id, (xmax = 0) as nueva`;
  if (filas[0].nueva) {
    await comprasDeCuentaNueva(db, filas[0].id as string, p.email);
    await capturar("registro_cuenta", filas[0].id as string, {}, p.email);
  }
  return filas[0].id as string;
};

export const leerProgreso = async (p: DatosPersona): Promise<Record<string, EstadoProgreso>> => {
  const db = sql();
  const id = await usuarioId(p);
  const filas = await db`select contenido_slug, estado from progreso where usuario_id = ${id}`;
  return Object.fromEntries(filas.map((f) => [f.contenido_slug as string, f.estado as EstadoProgreso]));
};

export const guardarProgreso = async (p: DatosPersona, slug: string, estado: EstadoProgreso) => {
  const db = sql();
  const c = contenidoValido(slug) ?? (await pasoPatrocinado(db, slug));
  if (!c) return { ok: false as const, motivo: "contenido-desconocido" };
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
  // Quien empieza un camino entra a su grupo de MailerLite, solo con la casilla de correos y con el envío encendido.
  await sincronizarCamino(db, { usuarioId: id, email: p.email, slug }).catch((e) => console.warn("No se pudo enviar a MailerLite", e));
  let celebrar = false;
  if (estado === "aplicada") {
    // Si los logros fallan, el progreso ya quedó guardado.
    celebrar = await registrarAplicado(id, slug).catch((e) => (console.warn("No se pudo guardar el logro", e), false));
  }
  return { ok: true as const, celebrar };
};

// Un logro por clave y por persona: repetir un clic no suma dos veces.
export const registrarLogro = async (id: string, clave: string, tipo: TipoEvento, slug: string | null) => {
  const db = sql();
  const nuevas = await db`
    insert into avance_eventos (usuario_id, clave, tipo, slug, dia, puntos)
    values (${id}, ${clave}, ${tipo}, ${slug}, ${hoyColombia()}, ${PUNTOS[tipo]})
    on conflict (usuario_id, clave) do nothing
    returning clave`;
  // Un paso nuevo hace que la invitación cuente: se revisa a quien invitó antes de que sume puntos.
  if (nuevas.length && tipo === "paso") {
    await revisarAliado(db, id).catch((e) => console.warn("No se pudo revisar la invitación", e));
    // Primer paso de la persona: es el momento en que su invitación cuenta.
    const pasos = await db`select count(*)::int as n from avance_eventos where usuario_id = ${id} and tipo = 'paso'`.catch(() => undefined);
    if (pasos?.[0]?.n === 1) await capturar("primer_paso", id, { paso: slug, ...(await delImpulsor(db, id)) });
  }
  return nuevas.length > 0;
};

// Si la cuenta llegó por el enlace de un negocio de Los primeros 10, su código va en los eventos. Nunca frena nada.
const delImpulsor = async (db: ReturnType<typeof sql>, id: string) => {
  const codigo = await impulsorDeReferido(db as unknown as Db, id).catch(() => undefined);
  return codigo ? { impulsor_codigo: codigo } : {};
};

const revisarAliado = async (db: ReturnType<typeof sql>, referidoId: string) => {
  const aliado = await aliadoDe(db, referidoId);
  if (aliado && (await hayPuntosRedes(db))) await revisarInvitaciones(db, aliado);
};

// Puntos del paso y, si con él quedan aplicados todos los pasos gratis de un camino, el cierre del camino.
// Devuelve true cuando toca mostrar la pantalla de logro: paso gratis de un camino, aplicado por primera vez.
const registrarAplicado = async (id: string, slug: string) => {
  const nuevo = await registrarLogro(id, `paso:${slug}`, "paso", slug);
  const db = sql();
  const filas = await db`select contenido_slug from progreso where usuario_id = ${id} and estado = 'aplicada'`;
  const aplicados = new Set(filas.map((f) => f.contenido_slug as string));
  const caminos = caminosConAvance();
  for (const c of caminos) {
    const gratis = pasosGratis(c);
    if (gratis.some((p) => p.slug === slug) && gratis.every((p) => aplicados.has(p.slug))) {
      await registrarLogro(id, `camino:${c.slug}`, "camino", c.slug);
    }
  }
  await cerrarPatrocinado(db, id, slug, aplicados).catch((e) => console.warn("No se pudo anotar el camino patrocinado", e));
  return nuevo && caminos.some((c) => pasosGratis(c).some((p) => p.slug === slug));
};

// Durante la semana patrocinada, terminar todos los pasos de un camino nuevo suma 150 puntos (patrocinio-camino.ts).
const cerrarPatrocinado = async (db: ReturnType<typeof sql>, id: string, slug: string, aplicados: Set<string>) => {
  const c = nuevosComoCaminos().find((x) => x.pasos.some((p) => p.slug === slug));
  if (!c || !c.pasos.every((p) => aplicados.has(p.slug))) return;
  const p = await patrocinioVigente(db, c.slug);
  if (p && (await premiarCaminoPatrocinado(db, id, c.slug, p.semana))) await anotarCifra(db, p.id, "termino");
};
