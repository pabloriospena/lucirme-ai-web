// Los pasos de un impulsor (db/050). POST JSON con accion: negocio, publicaciones o retirar. Pide cuenta.
// Responde { ok, error, campo }. Nada se publica solo: la ficha sale cuando Pablo la aprueba en /sesiones/admin.
import type { APIRoute } from "astro";
import { AUTORIZACION_VERSION } from "../../data/autorizacion.ts";
import { json, personaDe } from "../../lib/cuenta-peticion.ts";
import type { Db } from "../../lib/cuenta-datos.ts";
import { hayBaseDeDatos, sql } from "../../lib/db.ts";
import { borrarFotosImpulsor } from "../../lib/impulsor-fotos.ts";
import { enlaceSeguro, guardarNegocio, guardarPublicaciones, hayImpulsores, leerNegocio, redDe, retirarPropia } from "../../lib/impulsores.ts";
import { codigoDe } from "../../lib/invitaciones.ts";
import { usuarioId } from "../../lib/progreso-db.ts";

const NO = "No pudimos guardarlo. Intenta de nuevo.";
const SIN_CUPOS = "Ya no quedan cupos. Escríbeme por el canal de WhatsApp si quieres entrar en los siguientes.";

export const POST: APIRoute = async ({ request, locals }) => {
  try {
    if (!request.headers.get("content-type")?.includes("application/json")) return json({ ok: false, error: NO }, 400);
    const b = await request.json().catch(() => ({}));
    const p = await personaDe(locals);
    if (!p) return json({ ok: false, error: "Vuelve a entrar a tu cuenta." }, 401);
    const db = hayBaseDeDatos() ? (sql() as unknown as Db) : undefined;
    if (!db || !(await hayImpulsores(db))) return json({ ok: false, error: NO }, 503);
    const id = await usuarioId(p);

    if (b.accion === "retirar") {
      const x = await retirarPropia(db, id);
      if (x) await borrarFotosImpulsor(x.id, x.fotos).catch((e) => console.warn("[impulsores] No se borraron las fotos", e));
      return json({ ok: true });
    }

    if (b.accion === "negocio") {
      const leido = leerNegocio(b);
      if ("falta" in leido) return json({ ok: false, campo: leido.falta });
      if (b.autorizo !== true) return json({ ok: false, campo: "autorizo" });
      // El enlace de la ficha es el código de invitación de la cuenta.
      await codigoDe(p);
      const r = await guardarNegocio(db, id, leido.datos, AUTORIZACION_VERSION);
      if (r === "sin-cupos") return json({ ok: false, error: SIN_CUPOS }, 409);
      if (r === "publicado") return json({ ok: false, error: "Tu ficha ya está publicada. Para cambiarla escríbeme." }, 409);
      return json({ ok: true });
    }

    if (b.accion === "publicaciones") {
      const post = enlaceSeguro(b.post, 300);
      const red = redDe(post);
      if (!red) return json({ ok: false, campo: "post" });
      if (b.historia !== true) return json({ ok: false, campo: "historia" });
      const r = await guardarPublicaciones(db, id, red, post);
      if (r === "sin-cupos") return json({ ok: false, error: SIN_CUPOS }, 409);
      if (r !== "guardado") return json({ ok: false, error: NO }, 409);
      return json({ ok: true });
    }

    return json({ ok: false, error: NO }, 400);
  } catch (error: unknown) {
    console.error("[impulsor]", error);
    return json({ ok: false, error: NO }, 500);
  }
};
