// Sube el logo, las fotos y la captura de la historia de un impulsor (POST, formulario con foto y n, que es un número o
// "captura") y se las muestra a Pablo (GET, solo admin).
import type { APIRoute } from "astro";
import { json, personaDe } from "../../lib/cuenta-peticion.ts";
import type { Db } from "../../lib/cuenta-datos.ts";
import { hayBaseDeDatos, sql } from "../../lib/db.ts";
import { guardarFotoImpulsor, hayAlmacen, leerFotoImpulsor } from "../../lib/impulsor-fotos.ts";
import { hayImpulsores, MAX_FOTOS, miFicha } from "../../lib/impulsores.ts";
import { esAdmin } from "../../lib/portal.ts";
import { usuarioId } from "../../lib/progreso-db.ts";
import { esJpeg } from "../../lib/temporada/fotos.ts";

const NO = "No pudimos subir la foto. Prueba con otra en JPG o PNG.";

export const POST: APIRoute = async ({ request, locals }) => {
  try {
    const p = await personaDe(locals);
    if (!p) return json({ ok: false, error: "Vuelve a entrar a tu cuenta." }, 401);
    const db = hayBaseDeDatos() ? (sql() as unknown as Db) : undefined;
    if (!db || !(await hayImpulsores(db)) || !hayAlmacen()) return json({ ok: false, error: NO }, 503);
    const datos = await request.formData();
    const captura = datos.get("n") === "captura";
    const n = captura ? 0 : Number(datos.get("n"));
    const archivo = datos.get("foto");
    if (!Number.isInteger(n) || n < 0 || n >= MAX_FOTOS || !(archivo instanceof File) || archivo.size > 1_500_000) return json({ ok: false, error: NO }, 400);
    const bytes = new Uint8Array(await archivo.arrayBuffer());
    if (!esJpeg(bytes)) return json({ ok: false, error: NO }, 400);
    const ficha = await miFicha(db, await usuarioId(p));
    // Las fotos se suben después de guardar el negocio y mientras la ficha no esté publicada.
    if (!ficha || ficha.estado === "publicado" || ficha.estado === "retirado" || (!captura && n > ficha.fotos)) return json({ ok: false, error: NO }, 409);
    await guardarFotoImpulsor(ficha.id, captura ? "captura" : n, bytes);
    if (captura) await db`update impulsores set captura = true where id = ${ficha.id}`;
    else await db`update impulsores set fotos = greatest(fotos, ${n + 1}) where id = ${ficha.id}`;
    return json({ ok: true });
  } catch (error: unknown) {
    console.error("[impulsor-foto]", error);
    return json({ ok: false, error: NO }, 500);
  }
};

export const GET: APIRoute = async ({ locals, url }) => {
  const persona = await personaDe(locals);
  if (!persona || !hayBaseDeDatos() || !(await esAdmin(sql(), persona))) return new Response("No encontrado", { status: 404 });
  const id = url.searchParams.get("id") ?? "";
  const captura = url.searchParams.get("n") === "captura";
  const n = captura ? 0 : Number(url.searchParams.get("n"));
  if (!/^[0-9a-f-]{36}$/.test(id) || !Number.isInteger(n) || n < 0 || n >= MAX_FOTOS) return new Response("No encontrado", { status: 404 });
  const foto = await leerFotoImpulsor(id, captura ? "captura" : n);
  if (!foto) return new Response("No encontrado", { status: 404 });
  return new Response(foto as ReadableStream, {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex" },
  });
};
