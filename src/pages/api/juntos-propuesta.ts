// Recibe { texto, autorizo } de quien tiene cuenta y lo deja como propuesta de canje (db/049). No se muestra hasta que
// Pablo lo aprueba en /sesiones/admin.
import type { APIRoute } from "astro";
import { registrarAutorizacion } from "../../lib/autorizaciones.ts";
import { json, personaDe } from "../../lib/cuenta-peticion.ts";
import { hayBaseDeDatos, sql } from "../../lib/db.ts";
import type { Db } from "../../lib/cuenta-datos.ts";
import { hayJuntos, LARGO_PROPUESTA, limpiarPedido, proponer } from "../../lib/juntos.ts";
import { contar } from "../../lib/limite.ts";
import { usuarioId } from "../../lib/progreso-db.ts";

const NO = "No pudimos guardarlo. Intenta de nuevo.";

export const POST: APIRoute = async ({ request, locals }) => {
  try {
    if (!request.headers.get("content-type")?.includes("application/json")) return json({ ok: false, error: NO }, 400);
    const body = await request.json().catch(() => ({}));
    const p = await personaDe(locals);
    if (!p) return json({ ok: false, error: "Entra a tu cuenta para proponer." }, 401);
    const texto = limpiarPedido(body.texto, LARGO_PROPUESTA);
    if (texto.length < 2) return json({ ok: false, campo: "propuesta" }, 400);
    if (body.autorizo !== true) return json({ ok: false, campo: "autorizo-propuesta" }, 400);
    const db = hayBaseDeDatos() ? (sql() as unknown as Db) : undefined;
    if (!db || !(await hayJuntos(db))) return json({ ok: false, error: NO }, 503);
    const id = await usuarioId(p);
    if ((await contar(`juntos-propuesta:${id}`, 86400)) > 5) return json({ ok: false, error: "Ya mandaste varias hoy. Mañana puedes mandar más." }, 429);
    await proponer(db, id, texto);
    await registrarAutorizacion(p.email, "propuestaPuntos");
    return json({ ok: true });
  } catch (error: unknown) {
    console.error("[juntos-propuesta]", error);
    return json({ ok: false, error: NO }, 500);
  }
};
