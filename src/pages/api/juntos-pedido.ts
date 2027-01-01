// Recibe { pedido, email, autorizo, confirma, ms } y lo guarda en el registro de formularios (db/032). Con sesión,
// { conCuenta: true, pedido, autorizo } y el correo sale de la sesión, no del navegador.
// No manda nada a MailerLite ni envía correos. Lo que parece de un robot recibe la misma respuesta y no se guarda.
import type { APIRoute } from "astro";
import { registrarAutorizacion } from "../../lib/autorizaciones.ts";
import { personaDe } from "../../lib/cuenta-peticion.ts";
import { NO_SE_GUARDO, registrarFormulario } from "../../lib/funnel.ts";
import { FORMULARIO_PEDIDO, limpiarPedido } from "../../lib/juntos.ts";
import { contar } from "../../lib/limite.ts";
import { motivosDeRobot } from "../../lib/robots.ts";

const json = (cuerpo: Record<string, unknown>, status: number) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { "Content-Type": "application/json" } });

export const POST: APIRoute = async (ctx) => {
  const { request, locals } = ctx;
  try {
    const body = await request.json().catch(() => ({}));
    const conCuenta = body.conCuenta === true;
    const persona = conCuenta ? await personaDe(locals) : undefined;
    if (conCuenta && !persona) return json({ ok: false, error: "Entra a tu cuenta para enviarlo." }, 401);
    const email = persona ? persona.email : typeof body.email === "string" ? body.email.trim().slice(0, 160) : "";
    const pedido = limpiarPedido(body.pedido);

    if (!pedido) return json({ ok: false, campo: "pedido" }, 400);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ ok: false, campo: "email" }, 400);
    if (body.autorizo !== true) return json({ ok: false, campo: "autorizo" }, 400);

    // Con sesión la cuenta ya está comprobada.
    if (!persona && motivosDeRobot({ email, propuesta: pedido, trampa: body.confirma, ms: body.ms }).length) {
      return json({ ok: true }, 200);
    }
    const ip = (request.headers.get("x-forwarded-for") || "sin-ip").split(",")[0].trim();
    if ((await contar(`juntos:${ip}`, 3600)) > 5) {
      return json({ ok: false, error: "Recibimos varios pedidos desde tu conexión. Vuelve a intentarlo en una hora." }, 429);
    }

    // Sin el registro no hay dónde guardarlo, así que no se dice que llegó.
    const registro = await registrarFormulario(ctx, { email, nombre: persona?.nombre || undefined, tipo: "correo", formulario: FORMULARIO_PEDIDO, detalle: { pedido } });
    if (registro.estado !== "guardado") return json({ ok: false, error: NO_SE_GUARDO }, 503);
    await registrarAutorizacion(email, "pedidoAprender");
    return json({ ok: true }, 200);
  } catch (error: unknown) {
    console.error("[juntos-pedido] Error inesperado:", error);
    return json({ ok: false, error: "Servicio no disponible. Intenta más tarde." }, 500);
  }
};
