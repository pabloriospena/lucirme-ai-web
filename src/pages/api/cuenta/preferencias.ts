import type { APIRoute } from "astro";
import { hayBaseDeDatos, sql } from "../../../lib/db.ts";
import { usuarioId } from "../../../lib/progreso-db.ts";
import { CORREOS, guardarPreferencia } from "../../../lib/cuenta-datos.ts";
import { registrarAutorizacion } from "../../../lib/autorizaciones.ts";
import { quitarDeCaminos } from "../../../lib/mailerlite-camino.ts";
import { json, personaDe } from "../../../lib/cuenta-peticion.ts";

export const POST: APIRoute = async ({ locals, request }) => {
  if (!hayBaseDeDatos()) return json({ error: "sin-base" }, 503);
  const p = await personaDe(locals);
  if (!p) return json({ error: "sin-sesion" }, 401);
  const cuerpo = await request.json().catch(() => ({}));
  if (typeof cuerpo.clave !== "string" || typeof cuerpo.activa !== "boolean") return json({ error: "datos-invalidos" }, 400);
  const ok = await guardarPreferencia(sql(), await usuarioId(p), cuerpo.clave, cuerpo.activa);
  // Marcar la casilla de correos es la autorización para escribirle (Ley 1581 de 2012): se guarda qué texto aceptó.
  if (ok && cuerpo.clave === CORREOS.clave && cuerpo.activa) await registrarAutorizacion(p.email, "correos");
  // Al desmarcarla sale de los grupos de Claude y Evidencia. Si MailerLite falla, la casilla igual queda guardada.
  if (ok && cuerpo.clave === CORREOS.clave && !cuerpo.activa) {
    await quitarDeCaminos(p.email).catch((e) => console.warn("No se pudo quitar de los grupos de camino", e));
  }
  return ok ? json({ ok: true }) : json({ error: "datos-invalidos" }, 400);
};
