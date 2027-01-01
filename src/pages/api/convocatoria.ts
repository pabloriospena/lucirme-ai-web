// Recibe la postulación a la Convocatoria abierta y la guarda (db/050). No envía correos ni agrega a listas.
// Lo que parece de un robot recibe la misma respuesta y no se guarda.
import type { APIRoute } from "astro";
import { AUTORIZACION_VERSION } from "../../data/autorizacion.ts";
import { registrarAutorizacion } from "../../lib/autorizaciones.ts";
import { avisarSolicitud } from "../../lib/aviso-solicitud.ts";
import { hayConvocatoria, guardarPostulacion, leerPostulacion } from "../../lib/convocatoria.ts";
import { json, personaDe } from "../../lib/cuenta-peticion.ts";
import type { Db } from "../../lib/cuenta-datos.ts";
import { hayBaseDeDatos, sql } from "../../lib/db.ts";
import { contar } from "../../lib/limite.ts";
import { usuarioId } from "../../lib/progreso-db.ts";
import { motivosDeRobot } from "../../lib/robots.ts";

const NO = "No pudimos guardar tu postulación. Intenta de nuevo.";

export const POST: APIRoute = async ({ request, locals }) => {
  try {
    if (!request.headers.get("content-type")?.includes("application/json")) return json({ ok: false, error: NO }, 400);
    const b = await request.json().catch(() => ({}));
    const leida = leerPostulacion(b);
    if ("falta" in leida) return json({ ok: false, campo: leida.falta }, 400);
    if (b.autorizo !== true) return json({ ok: false, campo: "autorizo" }, 400);
    const p = await personaDe(locals);
    const d = leida.datos;
    if (!p && motivosDeRobot({ email: d.email, propuesta: d.problema, trampa: b.confirma, ms: b.ms }).length) return json({ ok: true });
    const ip = (request.headers.get("x-forwarded-for") || "sin-ip").split(",")[0].trim();
    if ((await contar(`convocatoria:${ip}`, 3600)) > 5) return json({ ok: false, error: "Recibimos varios envíos desde tu conexión. Vuelve a intentarlo en una hora." }, 429);
    const db = hayBaseDeDatos() ? (sql() as unknown as Db) : undefined;
    if (!db || !(await hayConvocatoria(db))) return json({ ok: false, error: NO }, 503);
    // La cuenta se enlaza solo si el correo escrito es uno de los suyos.
    const propia = p && (p.email.toLowerCase() === d.email || p.verificados.map((c) => c.toLowerCase()).includes(d.email));
    await guardarPostulacion(db, d, AUTORIZACION_VERSION, propia ? await usuarioId(p) : null);
    await registrarAutorizacion(d.email, "convocatoria");
    // Aviso a Pablo, con un tope diario para que un abuso del formulario no gaste el plan de Make.
    if ((await contar("aviso-convocatoria", 86400)) <= 30) {
      await avisarSolicitud({
        clase: "convocatoria", marca: d.negocio, asunto: "Convocatoria abierta. Llegó una postulación",
        titular: "Un negocio se postuló a la Convocatoria abierta.", detalle: "Sus datos y el problema están en el panel.",
      });
    }
    return json({ ok: true });
  } catch (error: unknown) {
    console.error("[convocatoria]", error);
    return json({ ok: false, error: NO }, 500);
  }
};
