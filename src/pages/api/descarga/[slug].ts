// Descarga de un contenido de pago que es un archivo. Solo con sesión y un derecho vigente sobre ese contenido.
import type { APIRoute } from "astro";
import { hayBaseDeDatos, sql } from "../../../lib/db.ts";
import { idClerk, RUTA_ENTRAR } from "../../../lib/cuenta-v2.ts";
import { leerArchivo } from "../../../lib/portal-archivos.ts";
import { ARCHIVOS_PAGO, rutaDelArchivo } from "../../../lib/pagos/archivos-pago.ts";

export const prerender = false;

export const GET: APIRoute = async ({ params, locals }) => {
  const slug = params.slug ?? "";
  const archivo = ARCHIVOS_PAGO[slug];
  if (!archivo || !hayBaseDeDatos()) return new Response(null, { status: 404 });
  let id: string | undefined;
  try { id = idClerk(locals); } catch {}
  if (!id) return new Response(null, { status: 302, headers: { Location: `${RUTA_ENTRAR}?redirect_url=${encodeURIComponent(`/v2/contenido/${slug}`)}` } });
  const [derecho] = await sql()`
    select 1 from derechos d join usuarios u on u.id = d.usuario_id
    where u.clerk_user_id = ${id} and d.contenido_slug = ${slug} and (d.hasta is null or d.hasta > now()) limit 1`;
  if (!derecho) return new Response(null, { status: 403 });
  const ruta = await rutaDelArchivo(slug);
  const flujo = ruta ? await leerArchivo(ruta) : undefined;
  if (!flujo) return new Response(null, { status: 404 });
  return new Response(flujo, {
    headers: {
      "Content-Type": archivo.tipo,
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(archivo.nombre)}`,
      "Cache-Control": "private, no-store",
    },
  });
};
