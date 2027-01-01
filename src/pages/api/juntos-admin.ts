// Mostrar u ocultar una propuesta de canje, desde /sesiones/admin. Solo administradores del portal.
import type { APIRoute } from "astro";
import { personaDe } from "../../lib/cuenta-peticion.ts";
import { hayBaseDeDatos, sql } from "../../lib/db.ts";
import type { Db } from "../../lib/cuenta-datos.ts";
import { revisarPropuesta } from "../../lib/juntos.ts";
import { esAdmin } from "../../lib/portal.ts";

export const POST: APIRoute = async ({ request, locals, redirect }) => {
  const persona = await personaDe(locals);
  if (!persona || !hayBaseDeDatos() || !(await esAdmin(sql(), persona))) return new Response("No encontrado", { status: 404 });
  const datos = await request.formData();
  const estado = datos.get("estado") === "aprobada" ? "aprobada" : "oculta";
  await revisarPropuesta(sql() as unknown as Db, String(datos.get("id") ?? ""), estado);
  return redirect("/sesiones/admin#propuestas", 303);
};
