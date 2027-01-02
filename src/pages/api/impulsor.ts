// Los pasos de un impulsor (db/050 y db/051). POST JSON con accion: negocio, redes, publicaciones o retirar. Pide cuenta.
// Responde { ok, error, campo }. Nada se publica solo: la ficha sale cuando Pablo la aprueba en /sesiones/admin.
import type { APIRoute } from "astro";
import { AUTORIZACION_VERSION } from "../../data/autorizacion.ts";
import { avisarSolicitud } from "../../lib/aviso-solicitud.ts";
import { json, personaDe } from "../../lib/cuenta-peticion.ts";
import type { Db } from "../../lib/cuenta-datos.ts";
import { hayBaseDeDatos, sql } from "../../lib/db.ts";
import { borrarFotosImpulsor, hayAlmacen } from "../../lib/impulsor-fotos.ts";
import {
  enlaceSeguro, guardarNegocio, guardarPublicaciones, guardarRedes, hayImpulsores, leerNegocio, leerRedes, miFicha, redDe, retirarPropia, REDES_VITRINA,
  type RedVitrina,
} from "../../lib/impulsores.ts";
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
      if (x) await borrarFotosImpulsor(x.id, x.fotos, x.captura).catch((e) => console.warn("[impulsores] No se borraron las fotos", e));
      return json({ ok: true });
    }

    if (b.accion === "negocio") {
      const leido = leerNegocio(b);
      if ("falta" in leido) return json({ ok: false, campo: leido.falta });
      if (b.autorizo !== true) return json({ ok: false, campo: "autorizo" });
      // El enlace de la ficha es el código de invitación de la cuenta.
      const codigo = await codigoDe(p);
      const antes = (await miFicha(db, id))?.estado;
      const r = await guardarNegocio(db, id, leido.datos, AUTORIZACION_VERSION);
      if (r === "sin-cupos") return json({ ok: false, error: SIN_CUPOS }, 409);
      if (r === "publicado") return json({ ok: false, error: "Tu ficha ya está publicada. Para cambiarla escríbeme." }, 409);
      if (r === "espera") return json({ ok: true, espera: true, codigo });
      // Aviso a Pablo solo cuando toma un cupo, no en cada cambio.
      if (antes !== "inscrito" && antes !== "enviado") {
        await avisarSolicitud({
          clase: "impulsor", marca: leido.datos.nombre, asunto: "Los primeros 10. Alguien tomó un cupo",
          titular: "Un negocio tomó un cupo de Los primeros 10.", detalle: "Tiene 48 horas para terminar los pasos.",
        });
      }
      return json({ ok: true, codigo });
    }

    if (b.accion === "redes") {
      const redes = leerRedes(b.redes);
      if (b.sigue !== true) return json({ ok: false, campo: "sigue" });
      if (redes.length === 0) return json({ ok: false, campo: "redes" });
      if ((await guardarRedes(db, id, redes)) !== "guardado") return json({ ok: false, error: NO }, 409);
      return json({ ok: true });
    }

    if (b.accion === "publicaciones") {
      const previa = await miFicha(db, id);
      if (!previa || previa.redes.length === 0) return json({ ok: false, error: NO }, 409);
      if (hayAlmacen() && !previa.captura) return json({ ok: false, campo: "captura" });
      // Un enlace por cada red que eligió, y que sea de esa red.
      const posts: Partial<Record<RedVitrina, string>> = {};
      for (const red of previa.redes) {
        const post = enlaceSeguro((b.posts as Record<string, unknown> | undefined)?.[red], 300);
        if (redDe(post) !== red) return json({ ok: false, campo: `post-${red}`, error: `Pega el enlace de tu post en ${REDES_VITRINA[red]}.` });
        posts[red] = post;
      }
      const r = await guardarPublicaciones(db, id, posts);
      if (r === "sin-cupos") return json({ ok: false, error: SIN_CUPOS }, 409);
      if (r !== "guardado") return json({ ok: false, error: NO }, 409);
      if (previa.estado !== "enviado") {
        await avisarSolicitud({
          clase: "impulsor", marca: previa.nombre, asunto: "Los primeros 10. Te toca publicar en 24 horas",
          titular: "Un negocio ya publicó y mandó sus pruebas.", detalle: "Publica su ficha antes de 24 horas.",
        });
      }
      return json({ ok: true });
    }

    return json({ ok: false, error: NO }, 400);
  } catch (error: unknown) {
    console.error("[impulsor]", error);
    return json({ ok: false, error: NO }, 500);
  }
};
