// Invitaciones de la persona con sesión. GET devuelve su código, su enlace y cuántas personas crearon cuenta con él.
// POST registra que esta persona llegó con el enlace de otra (el código viene en la cookie que deja el middleware).
import type { APIRoute } from "astro";
import { hayBaseDeDatos, sql } from "../../lib/db.ts";
import type { Db } from "../../lib/cuenta-datos.ts";
import { impulsorDeReferido } from "../../lib/impulsores.ts";
import { codigoDe, codigoValido, contarInvitados, COOKIE_REF, registrarInvitacion } from "../../lib/invitaciones.ts";
import { usuarioId } from "../../lib/progreso-db.ts";
import { capturar } from "../../lib/medicion.ts";

const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

const persona = async (locals: any) => {
  const auth = typeof locals.auth === "function" ? locals.auth() : locals.auth;
  const clerkUserId = auth?.userId;
  if (!clerkUserId) return undefined;
  const u = await locals.currentUser?.();
  const email = u?.primaryEmailAddress?.emailAddress ?? u?.emailAddresses?.[0]?.emailAddress;
  if (!email) return undefined;
  return { clerkUserId, email, cuentaCreadaEn: typeof u?.createdAt === "number" ? u.createdAt : undefined };
};

export const GET: APIRoute = async ({ locals, url }) => {
  if (!hayBaseDeDatos()) return json({ error: "sin-base" }, 503);
  const p = await persona(locals);
  if (!p) return json({ error: "sin-sesion" }, 401);
  const codigo = await codigoDe(p);
  return json({
    codigo,
    enlace: `${url.origin}/?ref=${codigo}`,
    invitados: await contarInvitados(p),
  });
};

export const POST: APIRoute = async ({ locals, cookies }) => {
  if (!hayBaseDeDatos()) return json({ error: "sin-base" }, 503);
  const p = await persona(locals);
  if (!p) return json({ error: "sin-sesion" }, 401);
  const codigo = cookies.get(COOKIE_REF)?.value;
  if (!codigoValido(codigo)) return json({ resultado: "sin-codigo" });
  const resultado = await registrarInvitacion(p, codigo);
  if (resultado === "registrada") {
    const id = await usuarioId(p);
    const negocio = await impulsorDeReferido(sql() as unknown as Db, id).catch(() => undefined);
    await capturar("invitacion_con_cuenta", id, negocio ? { impulsor_codigo: negocio } : {}, p.email);
  }
  // El código se usa una sola vez por navegador, haya contado o no.
  cookies.delete(COOKIE_REF, { path: "/" });
  return json({ resultado });
};
