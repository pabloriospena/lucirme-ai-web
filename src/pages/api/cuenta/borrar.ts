// Borrar mi cuenta. Pide la palabra BORRAR, borra los datos en Neon y después el usuario de Clerk.
// Si Clerk falla, repetirlo termina el trabajo.
import type { APIRoute } from "astro";
import { clerkClient } from "@clerk/astro/server";
import { hayBaseDeDatos, sql } from "../../../lib/db.ts";
import { esAdmin } from "../../../lib/portal.ts";
import { borrarDatosDeCuenta } from "../../../lib/cuenta-datos.ts";
import { json, personaDe } from "../../../lib/cuenta-peticion.ts";
import { quitarDeAvisos } from "../../../lib/mailerlite-pruebas.ts";

export const POST: APIRoute = async (context) => {
  if (!hayBaseDeDatos()) return json({ error: "No pudimos borrar la cuenta. Intenta más tarde." }, 503);
  const p = await personaDe(context.locals);
  if (!p) return json({ error: "Vuelve a entrar para borrar tu cuenta." }, 401);
  if (!context.request.headers.get("content-type")?.includes("application/json")) return json({ error: "datos-invalidos" }, 400);
  const cuerpo = await context.request.json().catch(() => ({}));
  if (cuerpo.confirmacion !== "BORRAR") return json({ error: "Escribe BORRAR para confirmar." }, 400);
  const db = sql();
  if (await esAdmin(db, { email: p.email.toLowerCase() })) return json({ error: "Esta cuenta administra el portal y no se borra desde aquí." }, 403);
  await quitarDeAvisos(p.email).catch((e) => console.warn("No se pudo quitar del grupo de avisos", e));
  try {
    await borrarDatosDeCuenta(db, p.clerkUserId, p.verificados);
    await clerkClient(context).users.deleteUser(p.clerkUserId);
  } catch (e) {
    console.error("No se pudo borrar la cuenta", e);
    return json({ error: "No pudimos terminar de borrar la cuenta. Intenta de nuevo." }, 502);
  }
  return json({ ok: true });
};
