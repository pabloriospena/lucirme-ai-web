// Publicar la ficha (que de una vez activa el mes de Premium), cambiar el video o retirar, desde /sesiones/admin.
// Solo administradores del portal.
import type { APIRoute } from "astro";
import { personaDe } from "../../lib/cuenta-peticion.ts";
import type { Db } from "../../lib/cuenta-datos.ts";
import { hayBaseDeDatos, sql } from "../../lib/db.ts";
import { enlaceSeguro, ocultarFicha, publicarFicha, regalarMes } from "../../lib/impulsores.ts";
import { esAdmin } from "../../lib/portal.ts";

export const POST: APIRoute = async ({ request, locals, redirect }) => {
  const persona = await personaDe(locals);
  if (!persona || !hayBaseDeDatos() || !(await esAdmin(sql(), persona))) return new Response("No encontrado", { status: 404 });
  const datos = await request.formData();
  const id = String(datos.get("id") ?? "");
  const accion = String(datos.get("accion") ?? "");
  let aviso = "";
  if (/^[0-9a-f-]{36}$/.test(id)) {
    const db = sql() as unknown as Db;
    if (accion === "publicar") {
      aviso = (await publicarFicha(db, id, enlaceSeguro(datos.get("video"), 300))) ? "publicada" : "sin-publicaciones";
      if (aviso === "publicada") {
        const regalo = await regalarMes(db, id).catch((e) => (console.warn("[impulsores] No se pudo activar Premium", e), "fallo"));
        if (regalo === "con-polar" || regalo === "fallo") aviso = `publicada-${regalo}`;
      }
    }
    else if (accion === "regalar") aviso = await regalarMes(db, id);
    else if (accion === "retirar") { await ocultarFicha(db, id); aviso = "retirada"; }
  }
  return redirect(`/sesiones/admin?impulsor=${aviso}#impulsores`, 303);
};
