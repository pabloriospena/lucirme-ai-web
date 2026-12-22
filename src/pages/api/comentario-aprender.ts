// Recibe { nombre, email, comentario, pagina, autorizo } y lo manda al webhook de Make. No guarda el comentario en la web.
import type { APIRoute } from "astro";
import { registrarAutorizacion } from "../../lib/autorizaciones";
import { comentariosSimulados, urlComentarios } from "../../lib/comentarios";
import { NO_SE_GUARDO, registrarFormulario } from "../../lib/funnel.ts";

const json = (cuerpo: Record<string, unknown>, status: number) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { "Content-Type": "application/json" } });
const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export const POST: APIRoute = async (ctx) => {
  const { request } = ctx;
  try {
    const body = await request.json().catch(() => ({}));
    // Campo trampa: las personas no lo ven.
    if (texto(body.sitio, 200)) return json({ ok: true }, 200);
    const nombre = texto(body.nombre, 80);
    const email = texto(body.email, 160);
    const comentario = texto(body.comentario, 1000);
    const pagina = /^\/[a-z0-9\/_-]{0,80}$/.test(texto(body.pagina, 81)) ? texto(body.pagina, 81) : "";

    if (!nombre) return json({ ok: false, campo: "nombre" }, 400);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ ok: false, campo: "email" }, 400);
    if (!comentario) return json({ ok: false, campo: "comentario" }, 400);
    if (body.autorizo !== true) return json({ ok: false, campo: "autorizo" }, 400);

    const registro = await registrarFormulario(ctx, { email, nombre, tipo: "correo", formulario: "comentario", detalle: { pagina, comentario } });
    if (registro.estado === "fallo") return json({ ok: false, error: NO_SE_GUARDO }, 503);

    if (comentariosSimulados()) return json({ ok: true, simulado: true }, 200);
    const url = urlComentarios();
    if (!url) return json({ ok: false, error: "Servicio no disponible. Intenta más tarde." }, 503);

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tipo: "comentario", nombre, correo: email, comentario, pagina, autorizo: true }),
    });
    if (!res.ok) {
      console.error(`[comentario-aprender] El webhook respondió ${res.status}`);
      return json({ ok: false, error: "No pudimos enviar tu comentario. Intenta de nuevo." }, 502);
    }
    await registrarAutorizacion(email, "comentario");
    return json({ ok: true }, 200);
  } catch (error: unknown) {
    console.error("[comentario-aprender] Error inesperado:", error);
    return json({ ok: false, error: "Servicio no disponible. Intenta más tarde." }, 500);
  }
};
