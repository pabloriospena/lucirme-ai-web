// Mi caja de prompts. POST en JSON guarda lo llenado; POST de formulario con quitar= lo saca y vuelve a Mi cuenta.
import type { APIRoute } from "astro";
import { hayBaseDeDatos, sql } from "../../lib/db.ts";
import { guardarEnCaja, hayCaja, quitarDeCaja } from "../../lib/caja-prompts.ts";
import { json, personaDe } from "../../lib/cuenta-peticion.ts";
import { usuarioId } from "../../lib/progreso-db.ts";

export const POST: APIRoute = async (context) => {
  const formulario = !context.request.headers.get("content-type")?.includes("application/json");
  const volver = () => context.redirect("/v2/mi-cuenta#mi-caja", 303);
  if (!hayBaseDeDatos()) return json({ error: "sin-base" }, 503);
  const p = await personaDe(context.locals);
  if (!p) return formulario ? volver() : json({ error: "sin-sesion" }, 401);
  const db = sql();
  if (!(await hayCaja(db))) return formulario ? volver() : json({ error: "sin-caja" }, 503);
  if (formulario) {
    const f = await context.request.formData().catch(() => undefined);
    await quitarDeCaja(db, p.clerkUserId, String(f?.get("quitar") ?? ""));
    return volver();
  }
  const cuerpo = await context.request.json().catch(() => ({}));
  const ok = await guardarEnCaja(db, await usuarioId(p), cuerpo.prompt, cuerpo.valores);
  return ok ? json({ ok: true }) : json({ error: "datos-invalidos" }, 400);
};
