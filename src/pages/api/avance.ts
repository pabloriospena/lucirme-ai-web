// Ya usé un prompt hoy. Suma 5 puntos y cuenta el día, como máximo una vez al día.
import type { APIRoute } from "astro";
import { hoyColombia } from "../../lib/avance.ts";
import { hayBaseDeDatos } from "../../lib/db.ts";
import { registrarLogro, usuarioId } from "../../lib/progreso-db.ts";

const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export const POST: APIRoute = async ({ locals, request }) => {
  if (!hayBaseDeDatos()) return json({ error: "sin-base" }, 503);
  const auth = typeof locals.auth === "function" ? locals.auth() : (locals as any).auth;
  const usuario = auth?.userId ? await (locals as any).currentUser?.() : undefined;
  const email = usuario?.primaryEmailAddress?.emailAddress ?? usuario?.emailAddresses?.[0]?.emailAddress;
  if (!auth?.userId || !email) return json({ error: "sin-sesion" }, 401);
  const cuerpo = await request.json().catch(() => ({}));
  if (cuerpo.accion !== "prompt") return json({ error: "datos-invalidos" }, 400);
  const id = await usuarioId({ clerkUserId: auth.userId, email });
  await registrarLogro(id, `prompt:${hoyColombia()}`, "prompt", null);
  return json({ ok: true });
};
