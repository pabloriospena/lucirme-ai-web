// Recibe el reporte de un problema en Metas y lo manda por correo. No pide cuenta y no guarda nada en la web.
import type { APIRoute } from "astro";
import { urlAvisoSolicitudes } from "../../../lib/aviso-solicitud.ts";
import { enVistaPrevia } from "../../../data/en-venta.ts";
import { json } from "../../../lib/cuenta-peticion.ts";
import { contar } from "../../../lib/limite.ts";
import { enviarReporte, leerReporte } from "../../../lib/metas/reporte.ts";

export const prerender = false;

const POR_HORA = 5;
const NO_SE_ENVIO = "No pudimos enviarlo. Intenta de nuevo.";

export const POST: APIRoute = async ({ request, clientAddress }) => {
  // Solo JSON: un formulario de otra web no puede mandarlo.
  if (!request.headers.get("content-type")?.startsWith("application/json")) return json({ error: NO_SE_ENVIO }, 400);
  const cuerpo = await request.json().catch(() => null);
  // Campo trampa: las personas no lo ven.
  if (cuerpo?.sitio) return json({ ok: true });
  const reporte = leerReporte(cuerpo);
  if ("falta" in reporte) return json({ error: reporte.falta === "correo" ? "Revisa tu correo." : "Escribe qué pasó para enviarlo." }, 400);
  let ip = "";
  try { ip = clientAddress; } catch {}
  if ((await contar(`metas:reporte:${ip || "anon"}`, 3600)) > POR_HORA) return json({ error: "Ya recibimos varios reportes tuyos. Prueba más tarde." }, 429);
  if (enVistaPrevia()) return json({ ok: true, simulado: true });
  const url = urlAvisoSolicitudes();
  if (!url || !(await enviarReporte(url, reporte))) return json({ error: NO_SE_ENVIO }, 502);
  return json({ ok: true });
};
