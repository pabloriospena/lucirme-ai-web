import type { APIRoute } from "astro";
import { hayBaseDeDatos, sql } from "../../../lib/db.ts";
import { usuarioId } from "../../../lib/progreso-db.ts";
import { guardarPreferencia } from "../../../lib/cuenta-datos.ts";
import { json, personaDe } from "../../../lib/cuenta-peticion.ts";

export const POST: APIRoute = async ({ locals, request }) => {
  if (!hayBaseDeDatos()) return json({ error: "sin-base" }, 503);
  const p = await personaDe(locals);
  if (!p) return json({ error: "sin-sesion" }, 401);
  const cuerpo = await request.json().catch(() => ({}));
  if (typeof cuerpo.clave !== "string" || typeof cuerpo.activa !== "boolean") return json({ error: "datos-invalidos" }, 400);
  const ok = await guardarPreferencia(sql(), await usuarioId(p), cuerpo.clave, cuerpo.activa);
  return ok ? json({ ok: true }) : json({ error: "datos-invalidos" }, 400);
};
