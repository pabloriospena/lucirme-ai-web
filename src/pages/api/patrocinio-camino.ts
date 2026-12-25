// Cifras del informe de un camino patrocinado. POST suma una visita; GET ?ir=<id> suma el clic y lleva a la marca.
// Solo sumas, sin nada de la persona. Los navegadores del equipo no cuentan (?interno=1).
import type { APIRoute } from "astro";
import { json } from "../../lib/cuenta-peticion.ts";
import { hayBaseDeDatos, sql } from "../../lib/db.ts";
import { contar } from "../../lib/limite.ts";
import { hoyColombia } from "../../lib/avance.ts";
import { COOKIE_INTERNO } from "../../lib/visita.ts";
import { anotarCifra, patrocinioPorId, patrocinioVigente, vigente } from "../../lib/patrocinio-camino.ts";

export const prerender = false;

const frenado = async (request: Request) => {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "sin-ip";
  return (await contar(`patrocinio-cifra:${ip}`, 3600)) > 200;
};

export const POST: APIRoute = async ({ request, cookies }) => {
  const cuerpo = await request.json().catch(() => ({}));
  const evento = cuerpo.evento === "abrio" || cuerpo.evento === "paso" ? cuerpo.evento : "";
  const paso = Number.isInteger(cuerpo.paso) && cuerpo.paso >= 0 && cuerpo.paso <= 9 ? cuerpo.paso : 0;
  if (!evento || !hayBaseDeDatos() || cookies.get(COOKIE_INTERNO)?.value === "1") return json({ ok: false });
  try {
    const db = sql();
    const p = await patrocinioVigente(db, String(cuerpo.camino ?? ""));
    if (!p || (await frenado(request))) return json({ ok: false });
    await anotarCifra(db, p.id, evento, evento === "paso" ? paso : 0);
    return json({ ok: true });
  } catch (e) {
    console.warn("No se pudo contar la visita patrocinada", e);
    return json({ ok: false });
  }
};

export const GET: APIRoute = async ({ url, request, cookies, redirect }) => {
  if (hayBaseDeDatos()) {
    try {
      const db = sql();
      const p = await patrocinioPorId(db, url.searchParams.get("ir") ?? "");
      // Solo lleva al enlace de un patrocinio aceptado, que se revisó antes.
      if (p && p.estado === "aceptada") {
        if (vigente(p, hoyColombia()) && cookies.get(COOKIE_INTERNO)?.value !== "1" && !(await frenado(request))) await anotarCifra(db, p.id, "clic");
        return redirect(p.enlace, 302);
      }
    } catch (e) {
      console.warn("No se pudo abrir el enlace de la marca", e);
    }
  }
  return redirect("/recursos", 302);
};
