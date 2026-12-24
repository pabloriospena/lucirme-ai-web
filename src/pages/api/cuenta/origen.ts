// Guarda el primer UTM con el que llegó la persona, una sola vez, en su cuenta.
// El UTM viene de la cookie que deja el middleware. Se borra después de guardarlo, haya servido o no.
import type { APIRoute } from "astro";
import { json, personaDe } from "../../../lib/cuenta-peticion.ts";
import { hayBaseDeDatos, sql } from "../../../lib/db.ts";
import { usuarioId } from "../../../lib/progreso-db.ts";
import { COOKIE_UTM, utmDeCookie } from "../../../lib/utm.ts";
import { COOKIE_REGISTRO } from "../../../lib/visita.ts";

export const POST: APIRoute = async ({ locals, cookies }) => {
  if (!hayBaseDeDatos()) return json({ error: "sin-base" }, 503);
  const p = await personaDe(locals);
  if (!p) return json({ error: "sin-sesion" }, 401);
  const utm = utmDeCookie(cookies.get(COOKIE_UTM)?.value);
  const recienPedida = Boolean(cookies.get(COOKIE_REGISTRO));
  if (!utm && !recienPedida) return json({ resultado: "sin-utm" });
  // Crea la fila de la cuenta si es nueva: ahí sale registro_cuenta, también en los pasos que no guardan avance.
  const id = await usuarioId(p);
  if (recienPedida) cookies.delete(COOKIE_REGISTRO, { path: "/" });
  if (!utm) return json({ resultado: "sin-utm" });
  // Solo la primera vez: si la cuenta ya tiene origen, no se pisa.
  const r = await sql()`
    update usuarios set origen_utm_source = ${utm.source ?? null}, origen_utm_medium = ${utm.medium ?? null},
      origen_utm_campaign = ${utm.campaign ?? null}, origen_at = now()
    where id = ${id} and origen_at is null returning id`;
  cookies.delete(COOKIE_UTM, { path: "/" });
  return json({ resultado: r[0] ? "guardado" : "ya-tenia" });
};
