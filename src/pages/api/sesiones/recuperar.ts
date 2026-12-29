// Panel de Pablo: una inscripción marcada como robot era de una persona. Solo administradores del portal.
import type { APIRoute } from "astro";
import type { Db } from "../../../lib/cuenta-datos.ts";
import { personaDe } from "../../../lib/cuenta-peticion.ts";
import { hayBaseDeDatos, sql } from "../../../lib/db.ts";
import { esAdmin } from "../../../lib/portal.ts";
import { recuperar } from "../../../lib/sospechosos.ts";

export const prerender = false;
const PANEL = "/sesiones/admin";

export const POST: APIRoute = async ({ request, locals, redirect }) => {
  const persona = await personaDe(locals);
  if (!persona) return redirect(`/v2/entrar?redirect_url=${encodeURIComponent(PANEL)}`, 303);
  if (!hayBaseDeDatos()) return redirect(`${PANEL}?error=base`, 303);
  if (!(await esAdmin(sql(), persona))) return new Response("No encontrado", { status: 404 });
  const id = String((await request.formData()).get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return redirect(`${PANEL}#robots`, 303);
  try {
    const ok = await recuperar(sql() as unknown as Db, id, {
      apiKey: (process.env.MAILERLITE_API_KEY || process.env.MAILERLITE_API_TOKEN || "").trim(),
      groupId: (process.env.MAILERLITE_GROUP_CLASES || "").trim(),
    });
    return redirect(`${PANEL}?recuperada=${ok ? "si" : "no"}#robots`, 303);
  } catch (e) {
    console.warn("[clases] No se pudo recuperar una inscripción marcada", e);
    return redirect(`${PANEL}?recuperada=no#robots`, 303);
  }
};
