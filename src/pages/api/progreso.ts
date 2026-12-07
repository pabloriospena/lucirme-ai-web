// Progreso de la persona con sesión. GET devuelve su progreso; POST guarda un estado de un contenido.
// Sin sesión responde 401 y la web sigue funcionando: las guías gratis se leen sin cuenta y la cuenta
// solo se pide para guardar el progreso (decisión de Pablo, 30 nov 2026).
import type { APIRoute } from "astro";
import { hayBaseDeDatos } from "../../lib/db.ts";
import { esEstado, guardarProgreso, leerProgreso, type DatosPersona } from "../../lib/progreso-db.ts";

const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

const persona = async (locals: any): Promise<DatosPersona | undefined> => {
  const auth = typeof locals.auth === "function" ? locals.auth() : locals.auth;
  const clerkUserId = auth?.userId;
  if (!clerkUserId) return undefined;
  const usuario = await locals.currentUser?.();
  const email = usuario?.primaryEmailAddress?.emailAddress ?? usuario?.emailAddresses?.[0]?.emailAddress;
  if (!email) return undefined;
  return { clerkUserId, email };
};

export const GET: APIRoute = async ({ locals }) => {
  if (!hayBaseDeDatos()) return json({ error: "sin-base" }, 503);
  const p = await persona(locals);
  if (!p) return json({ error: "sin-sesion" }, 401);
  return json({ progreso: await leerProgreso(p) });
};

export const POST: APIRoute = async ({ locals, request }) => {
  if (!hayBaseDeDatos()) return json({ error: "sin-base" }, 503);
  const p = await persona(locals);
  if (!p) return json({ error: "sin-sesion" }, 401);
  const cuerpo = await request.json().catch(() => ({}));
  const slug = typeof cuerpo.slug === "string" ? cuerpo.slug : "";
  if (!slug || !esEstado(cuerpo.estado)) return json({ error: "datos-invalidos" }, 400);
  const r = await guardarProgreso(p, slug, cuerpo.estado);
  return r.ok ? json({ ok: true, celebrar: r.celebrar }) : json({ error: r.motivo }, 400);
};
