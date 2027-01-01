// Suma una visita por el enlace de un impulsor, un toque en Conocer o una compartida de su ficha. Sin datos de la persona.
// La manda el navegador, así los robots que no corren scripts no cuentan. El equipo (?interno=1) tampoco.
import type { APIRoute } from "astro";
import { json } from "../../lib/cuenta-peticion.ts";
import type { Db } from "../../lib/cuenta-datos.ts";
import { hayBaseDeDatos, sql } from "../../lib/db.ts";
import { anotarConteo, hayImpulsores, type TipoConteo } from "../../lib/impulsores.ts";
import { codigoValido } from "../../lib/invitaciones.ts";
import { contar } from "../../lib/limite.ts";
import { COOKIE_INTERNO } from "../../lib/visita.ts";

const TIPOS: TipoConteo[] = ["visita", "boton", "compartida"];

export const POST: APIRoute = async ({ request, cookies }) => {
  try {
    if (!request.headers.get("content-type")?.includes("application/json")) return json({ ok: false }, 400);
    const b = await request.json().catch(() => ({}));
    if (!codigoValido(b.codigo) || !TIPOS.includes(b.tipo)) return json({ ok: false }, 400);
    if (cookies.get(COOKIE_INTERNO)?.value === "1" || !hayBaseDeDatos()) return json({ ok: true });
    const ip = (request.headers.get("x-forwarded-for") || "sin-ip").split(",")[0].trim();
    // Una misma conexión suma hasta 5 veces al día por negocio y tipo.
    if ((await contar(`impulsor:${b.tipo}:${b.codigo}:${ip}`, 86400)) > 5) return json({ ok: true });
    const db = sql() as unknown as Db;
    if (await hayImpulsores(db)) await anotarConteo(db, b.codigo, b.tipo);
    return json({ ok: true });
  } catch (error: unknown) {
    console.warn("[impulsor-marca]", error);
    return json({ ok: false }, 500);
  }
};
