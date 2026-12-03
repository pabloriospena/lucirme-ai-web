// Bloqueo del tramo de pago de la Ruta Claude (Pasos 5 a 7).
// Dos salidas: pagar en Hotmart o invitar a N personas que creen su cuenta.
// Todo lo que falta para abrir el bloqueo está apagado aquí y se enciende cuando existan:
//  - Fase 3 de Web LuciRMe v2 y el PR 101 con el webhook de Hotmart, que escribe en derechos.
//  - La clave HOTMART_HOTTOK y los ids de producto de Hotmart.
// Mientras tanto no se muestra precio, fecha, garantía ni preventa, y el botón de pago queda inactivo.
import { hayBaseDeDatos, sql } from "./db.ts";
import { INVITACIONES_REQUERIDAS } from "./invitaciones.ts";

/** Slug del derecho que abre los Pasos 5 a 7. El PR 101 debe mapear el producto de Hotmart a este slug. */
export const SLUG_TRAMO_PAGO = "ruta-claude-tramo-pago";

/** Se pone en true cuando existan el PR 101 mergeado, HOTMART_HOTTOK y los ids de producto. */
export const DESBLOQUEO_ACTIVO = false;

/** Enlace de checkout en Hotmart. Vacío hasta que Pablo cree el producto. No se inventa. */
export const HOTMART_TRAMO_URL = "";

/**
 * Se pone en true solo cuando se confirme en la ayuda de Anthropic que los artefactos piden plan de pago.
 * Hoy la documentación indica que están disponibles en el plan gratis, por eso el aviso del Paso 6
 * y la frase de los artefactos del aviso completo no se publican. Decisión pendiente de Pablo.
 */
export const ARTEFACTOS_PIDEN_PLAN_DE_PAGO = false;

export interface EstadoTramo {
  /** La persona tiene un derecho vigente sobre el tramo de pago. */
  desbloqueado: boolean;
  /** Personas que crearon cuenta con su enlace y todavía no se han gastado en otro recurso. */
  invitadosDisponibles: number;
  requeridas: number;
}

/** Lee el derecho de la persona. Solo lectura: las invitaciones no se consumen mientras el desbloqueo esté apagado. */
export const leerTramo = async (clerkUserId: string | undefined, invitadasConCuenta: number): Promise<EstadoTramo> => {
  const base: EstadoTramo = { desbloqueado: false, invitadosDisponibles: 0, requeridas: INVITACIONES_REQUERIDAS };
  if (!clerkUserId || !hayBaseDeDatos()) return base;
  try {
    const db = sql();
    const filas = await db`
      select d.contenido_slug, d.origen from derechos d join usuarios u on u.id = d.usuario_id
      where u.clerk_user_id = ${clerkUserId} and (d.hasta is null or d.hasta > now())`;
    const desbloqueado = filas.some((f) => f.contenido_slug === SLUG_TRAMO_PAGO);
    // Otro recurso desbloqueado con invitaciones pide 5 invitaciones nuevas.
    const gastadas = filas.filter((f) => f.origen === "invitacion" && f.contenido_slug !== SLUG_TRAMO_PAGO).length * INVITACIONES_REQUERIDAS;
    return { ...base, desbloqueado, invitadosDisponibles: Math.max(0, invitadasConCuenta - gastadas) };
  } catch (e) {
    console.warn("No se pudo leer el derecho del tramo de pago", e);
    return base;
  }
};

/** Enlace personal de invitación de quien tiene sesión. Vacío si no se puede armar. */
export const enlaceDeInvitacion = async (astro: { locals: any; url: URL }): Promise<string> => {
  if (!hayBaseDeDatos()) return "";
  try {
    const { codigoDe } = await import("./invitaciones.ts");
    const u = await astro.locals.currentUser?.();
    const email = u?.primaryEmailAddress?.emailAddress ?? u?.emailAddresses?.[0]?.emailAddress;
    const auth = typeof astro.locals.auth === "function" ? astro.locals.auth() : astro.locals.auth;
    if (auth?.userId && email) return `${astro.url.origin}/?ref=${await codigoDe({ clerkUserId: auth.userId, email })}`;
  } catch {}
  return "";
};
