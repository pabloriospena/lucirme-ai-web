// Premium con puntos desde Mi suscripción: canjear un mes por 1.200 puntos (con=puntos) o pedir el mes gratis por
// 16 invitados reales en el mes (con=invitados). Reglas LuciRMe sección 3. Vuelve a Mi suscripción con el resultado.
import type { APIRoute } from "astro";
import { personaDe } from "../../../lib/cuenta-peticion.ts";
import { usuarioId } from "../../../lib/progreso-db.ts";
import { hayBaseDeDatos, sql } from "../../../lib/db.ts";
import { capturar } from "../../../lib/medicion.ts";
import { canjearMesPremium, reclamarMesGratis } from "../../../lib/premium-puntos.ts";

const VOLVER = "/v2/mi-cuenta/premium";

export const POST: APIRoute = async ({ request, locals, redirect }) => {
  const persona = await personaDe(locals);
  if (!persona) return redirect(`/v2/entrar?redirect_url=${encodeURIComponent(VOLVER)}`, 303);
  if (!hayBaseDeDatos()) return redirect(`${VOLVER}?canje=error#puntos`, 303);
  const con = (await request.formData()).get("con");
  if (con !== "puntos" && con !== "invitados") return redirect(`${VOLVER}?canje=error#puntos`, 303);
  try {
    const id = await usuarioId({ clerkUserId: persona.clerkUserId, email: persona.email });
    const usuario = { id, clerkUserId: persona.clerkUserId };
    const r = con === "puntos" ? await canjearMesPremium(sql(), usuario) : await reclamarMesGratis(sql(), usuario);
    if (r.resultado === "canjeado" || r.resultado === "reclamado") {
      await capturar("suscripcion_confirmada", id, { producto: "personas", proveedor: con, meses: 1 }, persona.email);
    }
    return redirect(`${VOLVER}?canje=${r.resultado}#puntos`, 303);
  } catch (e) {
    console.warn("[premium] No se pudo canjear con puntos", e);
    return redirect(`${VOLVER}?canje=error#puntos`, 303);
  }
};
