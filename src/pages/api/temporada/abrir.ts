// Anota que un papelito ya se abrió, para que quien organiza sepa a quién le falta.
import type { APIRoute } from "astro";
import { json } from "../../../lib/cuenta-peticion.ts";
import { marcarAbierto, participante } from "../../../lib/temporada/datos.ts";
import { baseLista } from "../../../lib/temporada/servidor.ts";

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const form = await request.formData().catch(() => undefined);
  const db = await baseLista();
  const p = db && form && (await participante(db, String(form.get("clave") ?? "")));
  if (!db || !p) return json({ ok: false }, 404);
  await marcarAbierto(db, p.yo.clave);
  return json({ ok: true });
};
