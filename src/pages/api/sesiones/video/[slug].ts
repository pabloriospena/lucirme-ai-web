// Video de una grabación (Personas, corte C). Vive en Vercel Blob privado, como el ebook, y nadie llega a él por su
// dirección: solo Premium (o un administrador del portal) lo recibe por aquí. Pasa el rango que pide el navegador para
// poder adelantar y saltar a un capítulo.
import type { APIRoute } from "astro";
import { get } from "@vercel/blob";
import { personaDe } from "../../../../lib/cuenta-peticion.ts";
import { usuarioId } from "../../../../lib/progreso-db.ts";
import { hayBaseDeDatos, sql } from "../../../../lib/db.ts";
import { hayAlmacen } from "../../../../lib/portal-archivos.ts";
import { esAdmin } from "../../../../lib/portal.ts";
import { esPremium, leerSesionPorSlug } from "../../../../lib/sesiones.ts";

export const prerender = false;

export const GET: APIRoute = async ({ params, request, locals }) => {
  const slug = params.slug ?? "";
  if (!hayBaseDeDatos() || !hayAlmacen()) return new Response(null, { status: 404 });
  const persona = await personaDe(locals);
  if (!persona) return new Response(null, { status: 401 });
  try {
    const db = sql();
    const admin = await esAdmin(db, persona);
    const s = await leerSesionPorSlug(db, slug, !admin);
    if (!s?.grabacion) return new Response(null, { status: 404 });
    if (!admin && !(await esPremium(db, await usuarioId({ clerkUserId: persona.clerkUserId, email: persona.email })))) {
      return new Response(null, { status: 403 });
    }
    const rango = request.headers.get("range");
    const r = await get(s.grabacion, { access: "private", headers: rango ? { Range: rango } : undefined });
    if (!r?.stream) return new Response(null, { status: 404 });
    const h = new Headers({ "Cache-Control": "private, no-store", "Accept-Ranges": "bytes", "Content-Disposition": "inline" });
    for (const k of ["content-type", "content-length", "content-range"]) {
      const v = r.headers.get(k);
      if (v) h.set(k, v);
    }
    return new Response(r.stream, { status: r.headers.get("content-range") ? 206 : 200, headers: h });
  } catch (e) {
    console.warn("[sesiones] No se pudo entregar el video", slug, e);
    return new Response(null, { status: 500 });
  }
};
