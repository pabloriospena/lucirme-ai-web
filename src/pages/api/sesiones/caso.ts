// Mandar un caso para la sesión (Personas, corte C): una línea, solo Premium. Vuelve a /sesiones con el resultado.
import type { APIRoute } from "astro";
import { personaDe } from "../../../lib/cuenta-peticion.ts";
import { usuarioId } from "../../../lib/progreso-db.ts";
import { hayBaseDeDatos, sql } from "../../../lib/db.ts";
import { capturar } from "../../../lib/medicion.ts";
import { enviarCaso, esPremium, leerSesionPorSlug } from "../../../lib/sesiones.ts";

export const prerender = false;
const VOLVER = "/sesiones";

export const POST: APIRoute = async ({ request, locals, redirect }) => {
  const persona = await personaDe(locals);
  if (!persona) return redirect(`/v2/entrar?redirect_url=${encodeURIComponent(VOLVER)}`, 303);
  if (!hayBaseDeDatos()) return redirect(`${VOLVER}?caso=error#caso`, 303);
  const f = await request.formData();
  try {
    const id = await usuarioId({ clerkUserId: persona.clerkUserId, email: persona.email });
    if (!(await esPremium(sql(), id))) return redirect("/premium?desde=caso", 303);
    const sesion = await leerSesionPorSlug(sql(), String(f.get("sesion") ?? ""));
    const r = await enviarCaso(sql(), id, f.get("texto"), sesion?.id);
    if (!r.ok) return redirect(`${VOLVER}?caso=${r.error}#caso`, 303);
    await capturar("caso_enviado", id, { producto: "personas", sesion: sesion?.slug }, persona.email);
    return redirect(`${VOLVER}?caso=ok#caso`, 303);
  } catch (e) {
    console.warn("[sesiones] No se pudo guardar el caso", e);
    return redirect(`${VOLVER}?caso=error#caso`, 303);
  }
};
