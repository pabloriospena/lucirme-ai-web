// Cancelar Premium desde Mi suscripción (Personas, corte B), con el motivo en una línea. Aplica al final del periodo pagado.
// En pesos queda anotado: no hay cobro automático que detener. En dólares se anota el motivo y se sigue al portal de Polar,
// que es donde se detiene la renovación. Polar avisa y la web lo anota.
import type { APIRoute } from "astro";
import { personaDe } from "../../../lib/cuenta-peticion.ts";
import { usuarioId } from "../../../lib/progreso-db.ts";
import { hayBaseDeDatos, sql } from "../../../lib/db.ts";
import { capturar } from "../../../lib/medicion.ts";
import { cancelarPremium, portalPolarPremium } from "../../../lib/premium.ts";

const VOLVER = "/v2/mi-cuenta/premium";

export const POST: APIRoute = async ({ request, locals, redirect }) => {
  const persona = await personaDe(locals);
  if (!persona) return redirect(`/v2/entrar?redirect_url=${encodeURIComponent(VOLVER)}`, 303);
  if (!hayBaseDeDatos()) return redirect(`${VOLVER}?cancelar=error`, 303);
  const f = await request.formData();
  try {
    const id = await usuarioId({ clerkUserId: persona.clerkUserId, email: persona.email });
    const r = await cancelarPremium(sql(), id, f.get("motivo"));
    if (!r.ok) return redirect(`${VOLVER}?cancelar=${r.error}#cancelar`, 303);
    await capturar("suscripcion_cancelada", id, { producto: "personas", proveedor: r.proveedor }, persona.email);
    if (r.proveedor === "polar") {
      const portal = portalPolarPremium();
      return redirect(portal || `${VOLVER}?cancelar=portal#cancelar`, 303);
    }
    return redirect(`${VOLVER}?cancelar=ok`, 303);
  } catch (e) {
    console.warn("[premium] No se pudo cancelar", e);
    return redirect(`${VOLVER}?cancelar=error#cancelar`, 303);
  }
};
