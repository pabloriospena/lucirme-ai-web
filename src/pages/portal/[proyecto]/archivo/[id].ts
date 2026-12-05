// Descarga de un archivo del portal. Comprueba quién pregunta antes de leerlo.
import type { APIRoute } from "astro";
import { hayBaseDeDatos, sql } from "../../../../lib/db.ts";
import { archivoPara } from "../../../../lib/portal.ts";
import { hayAlmacen, leerArchivo } from "../../../../lib/portal-archivos.ts";
import { personaPortal } from "../../../../lib/portal-sesion.ts";

const noEncontrado = () => new Response("No encontrado", { status: 404 });

export const GET: APIRoute = async ({ params, locals }) => {
  const persona = await personaPortal(locals);
  if (!persona || !hayBaseDeDatos() || !hayAlmacen()) return noEncontrado();
  const f = await archivoPara(sql(), persona, params.proyecto ?? "", params.id ?? "");
  const cuerpo = f && (await leerArchivo(f.ruta));
  if (!f || !cuerpo) return noEncontrado();
  // Siempre como descarga, para que ningún archivo se ejecute dentro del sitio.
  return new Response(cuerpo, {
    headers: {
      "Content-Type": f.tipo,
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(f.nombre)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
};
