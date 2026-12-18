// Entrar a la sesión en vivo (Personas, corte C). El enlace nunca va en la página: aquí se revisa quién puede entrar
// (la sesión Premium solo Premium; la gratis, cualquiera con cuenta), que la sesión esté abierta, y se redirige.
import type { APIRoute } from "astro";
import { personaDe } from "../../../lib/cuenta-peticion.ts";
import { usuarioId } from "../../../lib/progreso-db.ts";
import { hayBaseDeDatos, sql } from "../../../lib/db.ts";
import { capturar } from "../../../lib/medicion.ts";
import { enlaceParaEntrar, esPremium, slugValido } from "../../../lib/sesiones.ts";

export const prerender = false;

export const GET: APIRoute = async ({ url, locals, redirect }) => {
  const slug = url.searchParams.get("slug") ?? "";
  if (!slugValido(slug)) return redirect("/sesiones?entrar=no-existe", 303);
  const persona = await personaDe(locals);
  if (!persona) return redirect(`/v2/entrar?redirect_url=${encodeURIComponent("/sesiones")}`, 303);
  if (!hayBaseDeDatos()) return redirect("/sesiones?entrar=error", 303);
  try {
    const id = await usuarioId({ clerkUserId: persona.clerkUserId, email: persona.email });
    const r = await enlaceParaEntrar(sql(), slug, { conSesion: true, premium: await esPremium(sql(), id) });
    if ("error" in r) return redirect(`/sesiones?entrar=${r.error}`, 303);
    await capturar("sesion_entrada", id, { producto: "personas", sesion: slug, tipo: r.sesion.tipo }, persona.email);
    return new Response(null, { status: 303, headers: { Location: r.enlace, "Cache-Control": "private, no-store" } });
  } catch (e) {
    console.warn("[sesiones] No se pudo entrar", e);
    return redirect("/sesiones?entrar=error", 303);
  }
};
