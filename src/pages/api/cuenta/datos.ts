// Descargar mis datos: un archivo con lo que la web guarda de quien tiene la sesión.
import type { APIRoute } from "astro";
import { hayBaseDeDatos, sql } from "../../../lib/db.ts";
import { exportarDatos } from "../../../lib/cuenta-datos.ts";
import { json, personaDe } from "../../../lib/cuenta-peticion.ts";

export const GET: APIRoute = async ({ locals }) => {
  if (!hayBaseDeDatos()) return json({ error: "sin-base" }, 503);
  const p = await personaDe(locals);
  if (!p) return json({ error: "sin-sesion" }, 401);
  const datos = await exportarDatos(sql(), p.clerkUserId, p.verificados);
  return new Response(JSON.stringify({ nombre: p.nombre, correo: p.email, ...datos }, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="mis-datos-lucirme.json"',
      "Cache-Control": "no-store",
    },
  });
};
