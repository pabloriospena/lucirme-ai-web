// Guarda solo el correo de quien arma su plan de Metas y no paga todavía, para poder volver a escribirle. El plan sigue
// en su navegador. Sin MAILERLITE_GROUP_METAS_SIN_PAGAR queda la autorización en la base y no se envía nada.
import type { APIRoute } from "astro";
import { enVistaPrevia } from "../../../data/en-venta.ts";
import { registrarAutorizacion } from "../../../lib/autorizaciones.ts";
import { json } from "../../../lib/cuenta-peticion.ts";
import { contar } from "../../../lib/limite.ts";

export const prerender = false;

const NO_QUEDO = "No pudimos guardar tu correo. Intenta de nuevo.";

export const POST: APIRoute = async ({ request, clientAddress }) => {
  // Solo JSON: un formulario de otra web no puede mandarlo.
  if (!request.headers.get("content-type")?.startsWith("application/json")) return json({ error: NO_QUEDO }, 400);
  const cuerpo = await request.json().catch(() => null);
  const email = String(cuerpo?.email ?? "").trim().toLowerCase();
  if (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Revisa tu correo." }, 400);
  let ip = "";
  try { ip = clientAddress; } catch {}
  if ((await contar(`metas:correo:${ip || "anon"}`, 3600)) > 5) return json({ error: "Ya recibimos varios correos desde tu red. Prueba más tarde." }, 429);
  if (enVistaPrevia()) return json({ ok: true, simulado: true });
  if (!(await registrarAutorizacion(email, "metasCorreo"))) return json({ error: NO_QUEDO }, 503);
  const clave = (process.env.MAILERLITE_API_KEY || process.env.MAILERLITE_API_TOKEN || "").trim();
  const grupo = (process.env.MAILERLITE_GROUP_METAS_SIN_PAGAR || "").trim();
  if (clave && grupo) {
    // Si MailerLite falla, el correo y la autorización ya quedaron en la base.
    await fetch("https://connect.mailerlite.com/api/subscribers", {
      method: "POST",
      headers: { Authorization: `Bearer ${clave}`, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ email, groups: [grupo] }),
      signal: AbortSignal.timeout(3000),
    }).then((r) => { if (!r.ok) throw new Error(`MailerLite ${r.status}`); }).catch((e) => console.warn("[metas] No se envió a MailerLite", e));
  }
  return json({ ok: true });
};
