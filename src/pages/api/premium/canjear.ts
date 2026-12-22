// Premium con puntos desde Mi suscripción: canjear un mes por 1.200 puntos (Reglas LuciRMe sección 3).
// El formulario manda `vistos`, los meses ya canjeados que la persona veía: un envío repetido no gasta dos veces.
// Vuelve a Mi suscripción con el resultado.
import type { APIRoute } from "astro";
import { personaDe } from "../../../lib/cuenta-peticion.ts";
import { usuarioId } from "../../../lib/progreso-db.ts";
import { hayBaseDeDatos, sql } from "../../../lib/db.ts";
import { capturar } from "../../../lib/medicion.ts";
import { canjearMesPremium, PUNTOS_MES_PREMIUM } from "../../../lib/premium-puntos.ts";

const VOLVER = "/v2/mi-cuenta/premium";

export const POST: APIRoute = async ({ request, locals, redirect }) => {
  const persona = await personaDe(locals);
  if (!persona) return redirect(`/v2/entrar?redirect_url=${encodeURIComponent(VOLVER)}`, 303);
  if (!hayBaseDeDatos()) return redirect(`${VOLVER}?canje=error#puntos`, 303);
  const datos = await request.formData();
  const vistosTexto = String(datos.get("vistos") ?? "");
  const vistos = /^\d{1,4}$/.test(vistosTexto) ? Number(vistosTexto) : undefined;
  try {
    const id = await usuarioId({ clerkUserId: persona.clerkUserId, email: persona.email });
    const r = await canjearMesPremium(sql(), { id, clerkUserId: persona.clerkUserId }, undefined, vistos);
    if (r.resultado === "canjeado" && "reparto" in r && r.reparto) {
      await capturar("suscripcion_canjeada", id, {
        producto: "personas", meses: 1, puntos: PUNTOS_MES_PREMIUM,
        puntos_invitacion: r.reparto.invitacion, puntos_aprendizaje: r.reparto.aprendizaje, puntos_redes: r.reparto.redes, puntos_pruebas: r.reparto.pruebas,
      }, persona.email);
    }
    return redirect(`${VOLVER}?canje=${r.resultado}#puntos`, 303);
  } catch (e) {
    console.warn("[premium] No se pudo canjear con puntos", e);
    return redirect(`${VOLVER}?canje=error#puntos`, 303);
  }
};
