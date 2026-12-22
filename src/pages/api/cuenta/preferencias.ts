import type { APIRoute } from "astro";
import { hayBaseDeDatos, sql } from "../../../lib/db.ts";
import { usuarioId } from "../../../lib/progreso-db.ts";
import { AVISOS_PRUEBAS, CORREOS, guardarPreferencia } from "../../../lib/cuenta-datos.ts";
import { registrarAutorizacion } from "../../../lib/autorizaciones.ts";
import { quitarDeCaminos } from "../../../lib/mailerlite-camino.ts";
import { quitarDeAvisos, sincronizarAviso } from "../../../lib/mailerlite-pruebas.ts";
import { capturar } from "../../../lib/medicion.ts";
import { json, personaDe } from "../../../lib/cuenta-peticion.ts";

export const POST: APIRoute = async ({ locals, request }) => {
  if (!hayBaseDeDatos()) return json({ error: "sin-base" }, 503);
  const p = await personaDe(locals);
  if (!p) return json({ error: "sin-sesion" }, 401);
  const cuerpo = await request.json().catch(() => ({}));
  if (typeof cuerpo.clave !== "string" || typeof cuerpo.activa !== "boolean") return json({ error: "datos-invalidos" }, 400);
  const usuario = await usuarioId(p);
  const ok = await guardarPreferencia(sql(), usuario, cuerpo.clave, cuerpo.activa);
  // Marcar la casilla de correos es la autorización para escribirle (Ley 1581 de 2012): se guarda qué texto aceptó.
  if (ok && cuerpo.clave === CORREOS.clave && cuerpo.activa) await registrarAutorizacion(p.email, "correos");
  // Al desmarcarla sale de los grupos de Claude y Evidencia. Si MailerLite falla, la casilla igual queda guardada.
  if (ok && cuerpo.clave === CORREOS.clave && !cuerpo.activa) {
    await quitarDeCaminos(p.email).catch((e) => console.warn("No se pudo quitar de los grupos de camino", e));
  }
  // Avisos de proyectos nuevos: entra al grupo o sale de él, sin borrarse de MailerLite.
  if (ok && cuerpo.clave === AVISOS_PRUEBAS.clave) {
    if (cuerpo.activa) {
      await registrarAutorizacion(p.email, "avisoPruebas");
      await capturar("prueba_aviso_inscrito", usuario, { lugar: "cuenta" }, p.email);
    }
    await (cuerpo.activa ? sincronizarAviso(sql(), { usuarioId: usuario, email: p.email }) : quitarDeAvisos(p.email))
      .catch((e) => console.warn("No se pudo actualizar el grupo de avisos", e));
  }
  return ok ? json({ ok: true }) : json({ error: "datos-invalidos" }, 400);
};
