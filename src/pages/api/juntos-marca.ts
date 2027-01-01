// Recibe { tipo, clave } y anota una marca por persona (db/049): ya compartí, un proyecto compartido o un voto.
// Votar pide cuenta, así el número es de personas. Sin cuenta, la persona es un número al azar guardado en una cookie.
// Ninguna marca da puntos. Devuelve cuántas personas van con esa marca.
import type { APIRoute } from "astro";
import { json, personaDe } from "../../lib/cuenta-peticion.ts";
import { hayBaseDeDatos, sql } from "../../lib/db.ts";
import type { Db } from "../../lib/cuenta-datos.ts";
import { claveValida, COOKIE_JUNTOS, hayJuntos, marcar, type TipoMarca } from "../../lib/juntos.ts";
import { contar } from "../../lib/limite.ts";
import { usuarioId } from "../../lib/progreso-db.ts";

const NO = "No pudimos guardarlo. Intenta de nuevo.";

export const POST: APIRoute = async ({ request, locals, cookies, url }) => {
  try {
    // Solo desde la propia web y con JSON, así otro sitio no puede sumar a nombre de nadie.
    if (!request.headers.get("content-type")?.includes("application/json")) return json({ ok: false, error: NO }, 400);
    const body = await request.json().catch(() => ({}));
    const db = hayBaseDeDatos() ? (sql() as unknown as Db) : undefined;
    if (!db || !(await hayJuntos(db))) return json({ ok: false, error: NO }, 503);
    const tipo = body.tipo as TipoMarca;
    const clave = await claveValida(db, body.tipo, body.clave);
    if (clave === undefined) return json({ ok: false, error: NO }, 400);

    const p = await personaDe(locals);
    if (tipo === "voto" && !p) return json({ ok: false, error: "Votar pide una cuenta gratis." }, 401);

    let persona: string;
    let id: string | undefined;
    if (p) {
      id = await usuarioId(p);
      persona = `c:${id}`;
    } else {
      const ip = (request.headers.get("x-forwarded-for") || "sin-ip").split(",")[0].trim();
      let visitante = cookies.get(COOKIE_JUNTOS)?.value ?? "";
      if (!/^[0-9a-f-]{36}$/.test(visitante)) {
        // Borrar la cookie no sirve para sumar muchas veces desde la misma conexión.
        if ((await contar(`juntos-marca:${tipo}:${clave}:${ip}`, 86400)) > 3) return json({ ok: false, error: NO }, 429);
        visitante = crypto.randomUUID();
        cookies.set(COOKIE_JUNTOS, visitante, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: true, secure: url.protocol === "https:" });
      }
      persona = `v:${visitante}`;
    }
    return json({ ok: true, n: await marcar(db, tipo, clave, persona, id) });
  } catch (error: unknown) {
    console.error("[juntos-marca]", error);
    return json({ ok: false, error: NO }, 500);
  }
};
