// Guarda el correo de quien pide aviso de un contenido que todavía no se vende. No escribe a nadie.
// La lista se lee en la tabla autorizaciones, formulario aviso:slug.
import type { APIRoute } from "astro";
import { AUTORIZACION, AUTORIZACION_VERSION } from "../../data/autorizacion.ts";
import { soloPremium } from "../../data/en-venta.ts";
import { hayBaseDeDatos, sql } from "../../lib/db.ts";
import { contar } from "../../lib/limite.ts";
import { PRODUCTOS } from "../../lib/pagos/productos.ts";

const json = (cuerpo: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const body = await request.json().catch(() => ({}));
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const recurso = typeof body.recurso === "string" ? body.recurso : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return json({ ok: false, error: "Escribe un correo válido." }, 400);
  if (!(Object.hasOwn(PRODUCTOS.wompi, recurso) || recurso === "ruta-product-paso-0")) return json({ ok: false, error: "Ese contenido no existe." }, 400);
  if (body.autorizo !== true) return json({ ok: false, error: "Marca la casilla para que podamos escribirte." }, 400);
  let ip = "sin-ip";
  try { ip = clientAddress || ip; } catch {}
  if ((await contar(`aviso-contenido:${ip}`, 600)) > 10) return json({ ok: false, error: "Ya recibimos varios envíos. Intenta más tarde." }, 429);
  if (!hayBaseDeDatos()) return json({ ok: false, error: "Servicio no disponible. Intenta más tarde." }, 503);
  try {
    const db = sql();
    await db`insert into autorizaciones (email, formulario, version, texto)
      values (${email}, ${`aviso:${recurso}`}, ${AUTORIZACION_VERSION}, ${AUTORIZACION[soloPremium(recurso) ? "avisoPremium" : "avisoContenido"]})`;
  } catch (e) {
    console.error("[aviso-contenido] No se guardó", e);
    return json({ ok: false, error: "No pudimos guardar tu correo. Intenta de nuevo." }, 502);
  }
  return json({ ok: true });
};
