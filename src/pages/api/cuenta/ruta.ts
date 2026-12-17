// Borrar mis respuestas (Personas, corte A, 17 dic 2026). Borra la ruta y las respuestas del arranque, también la tarea
// que quita tiempo. El avance de los pasos, los puntos y las invitaciones no se tocan. Vuelve a Mi cuenta.
import type { APIRoute } from "astro";
import { hayBaseDeDatos, sql } from "../../../lib/db.ts";
import { idClerk, RUTA_ENTRAR, RUTA_MI_CUENTA } from "../../../lib/cuenta-v2.ts";
import { borrarRuta } from "../../../lib/ruta-db.ts";

export const POST: APIRoute = async ({ locals, redirect }) => {
  const clerkUserId = idClerk(locals);
  if (!clerkUserId) return redirect(`${RUTA_ENTRAR}?redirect_url=${encodeURIComponent(RUTA_MI_CUENTA)}`, 303);
  if (!hayBaseDeDatos()) return redirect(`${RUTA_MI_CUENTA}?ruta=error#tu-ruta`, 303);
  try {
    await borrarRuta(sql(), clerkUserId);
  } catch (e) {
    console.warn("No se pudieron borrar las respuestas de la ruta", e);
    return redirect(`${RUTA_MI_CUENTA}?ruta=error#tu-ruta`, 303);
  }
  return redirect(`${RUTA_MI_CUENTA}?ruta=borrada#tu-ruta`, 303);
};
