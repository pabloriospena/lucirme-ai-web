// Cada participante anota lo que le gustaría recibir. Lo ve quien le regala.
import type { APIRoute } from "astro";
import { json } from "../../../lib/cuenta-peticion.ts";
import { contar } from "../../../lib/limite.ts";
import { guardarDeseos, participante } from "../../../lib/temporada/datos.ts";
import { baseLista } from "../../../lib/temporada/servidor.ts";
import { corto } from "../../../lib/temporada/tarjeta.ts";

export const prerender = false;

export const POST: APIRoute = async ({ request, clientAddress }) => {
  if (Number(request.headers.get("content-length")) > 10_000) return json({ error: "El texto es muy largo." }, 413);
  const form = await request.formData().catch(() => undefined);
  let quien = "anon";
  try { quien = clientAddress; } catch {}
  if ((await contar(`temporada:deseos:${quien}`, 3600)) > 60) return json({ error: "Hiciste muchos intentos. Prueba en una hora." }, 429);
  const db = await baseLista();
  const p = db && form && (await participante(db, String(form.get("clave") ?? "")));
  if (!db || !form || !p) return json({ error: "No pudimos guardarlo." }, 404);
  await guardarDeseos(db, p.yo.clave, corto(form.get("deseos"), 400));
  return json({ ok: true });
};
