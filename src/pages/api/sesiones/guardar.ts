// Panel de Pablo (Personas, corte C): crear o editar una sesión. Solo administradores del portal.
import type { APIRoute } from "astro";
import { personaDe } from "../../../lib/cuenta-peticion.ts";
import { hayBaseDeDatos, sql } from "../../../lib/db.ts";
import { esAdmin } from "../../../lib/portal.ts";
import { guardarSesion } from "../../../lib/sesiones.ts";

export const prerender = false;
const PANEL = "/sesiones/admin";

export const POST: APIRoute = async ({ request, locals, redirect }) => {
  const persona = await personaDe(locals);
  if (!persona) return redirect(`/v2/entrar?redirect_url=${encodeURIComponent(PANEL)}`, 303);
  if (!hayBaseDeDatos()) return redirect(`${PANEL}?error=base`, 303);
  if (!(await esAdmin(sql(), persona))) return new Response("No encontrado", { status: 404 });
  const f = await request.formData();
  const t = (k: string) => String(f.get(k) ?? "");
  const slug = t("slug").trim().toLowerCase();
  try {
    const r = await guardarSesion(sql(), {
      slug, titulo: t("titulo"), tema: t("tema"), tipo: t("tipo"), fecha: t("fecha"), hora: t("hora"), duracion: t("duracion"),
      enlace: t("enlace"), grabacion: t("grabacion"), capitulos: t("capitulos"), recurso: t("recurso"), resuelto: t("resuelto"),
      publicada: f.get("publicada") === "si",
    });
    return redirect(r.ok ? `${PANEL}?guardada=${slug}` : `${PANEL}?error=${r.error}&editar=${encodeURIComponent(slug)}`, 303);
  } catch (e) {
    console.warn("[sesiones] No se pudo guardar la sesión", e);
    return redirect(`${PANEL}?error=guardar`, 303);
  }
};
