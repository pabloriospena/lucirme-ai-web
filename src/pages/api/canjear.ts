// Canjea puntos por un contenido. Entrega automática: abre el acceso y la persona lo lee en /v2/contenido/[slug].
import type { APIRoute } from "astro";
import { json, personaDe } from "../../lib/cuenta-peticion.ts";
import { hayBaseDeDatos, sql } from "../../lib/db.ts";
import { usuarioId } from "../../lib/progreso-db.ts";
import { canjear, canjeDisponible } from "../../lib/puntos.ts";
import { capturar } from "../../lib/medicion.ts";

export const POST: APIRoute = async ({ locals, request }) => {
  if (!canjeDisponible()) return json({ error: "no-disponible" }, 404);
  if (!hayBaseDeDatos()) return json({ error: "sin-base" }, 503);
  const p = await personaDe(locals);
  if (!p) return json({ error: "sin-sesion" }, 401);
  const cuerpo = await request.json().catch(() => ({}));
  const slug = typeof cuerpo.slug === "string" ? cuerpo.slug : "";
  if (!canjeDisponible(slug)) return json({ error: "no-disponible" }, 404);
  const id = await usuarioId(p);
  const resultado = await canjear(sql(), { id, clerkUserId: p.clerkUserId }, slug, process.env.VERCEL_ENV !== "preview");
  if (resultado === "canjeado") await capturar("canje_hecho", id, { contenido: slug }, p.email);
  return json({ resultado }, resultado === "canjeado" || resultado === "ya-lo-tienes" ? 200 : 409);
};
