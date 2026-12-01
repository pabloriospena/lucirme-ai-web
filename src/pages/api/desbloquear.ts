// Desbloquea un recurso de pago con invitaciones. Cada 5 personas que crearon cuenta con el enlace de quien pide
// desbloquean un recurso. Solo funciona para recursos con contenido en src/data/contenido-pago.ts.
import type { APIRoute } from "astro";
import { hayBaseDeDatos } from "../../lib/db.ts";
import { desbloquearConInvitaciones } from "../../lib/derechos.ts";

const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export const POST: APIRoute = async ({ locals, request }) => {
  if (!hayBaseDeDatos()) return json({ error: "sin-base" }, 503);
  const auth = typeof locals.auth === "function" ? locals.auth() : locals.auth;
  const clerkUserId = auth?.userId;
  if (!clerkUserId) return json({ error: "sin-sesion" }, 401);
  const u = await (locals as any).currentUser?.();
  const email = u?.primaryEmailAddress?.emailAddress ?? u?.emailAddresses?.[0]?.emailAddress;
  if (!email) return json({ error: "sin-sesion" }, 401);
  const cuerpo = await request.json().catch(() => ({}));
  const slug = typeof cuerpo.slug === "string" ? cuerpo.slug : "";
  if (!slug) return json({ error: "datos-invalidos" }, 400);
  const resultado = await desbloquearConInvitaciones({ clerkUserId, email }, slug);
  return json({ resultado }, resultado === "sin-invitaciones" ? 403 : 200);
};
