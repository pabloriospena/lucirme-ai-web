// Lleva a pagar a quien tiene sesión, con el correo de su cuenta. No cobra nada aquí.
import type { APIRoute } from "astro";
import { json, personaDe } from "../../../lib/cuenta-peticion.ts";
import { esAdminVerificado } from "../../../lib/admin-verificado.ts";
import { hayBaseDeDatos } from "../../../lib/db.ts";
import { usuarioId } from "../../../lib/progreso-db.ts";
import { COBRO_DIRECTO_ACTIVO, urlDeCobro } from "../../../lib/pagos/cobro.ts";
import { PRODUCTOS, SLUG_SUSCRIPCION } from "../../../lib/pagos/productos.ts";
import { entregable, soloPremium } from "../../../data/en-venta.ts";
import { DESBLOQUEO_ACTIVO, SLUG_TRAMO_PAGO } from "../../../lib/tramo-pago.ts";

export const GET: APIRoute = async ({ url, locals }) => {
  // En producción no se cobra hasta que el desbloqueo esté encendido.
  const vistaPrevia = process.env.VERCEL_ENV === "preview" || import.meta.env.DEV;
  const slug = url.searchParams.get("producto") ?? "";
  const activo = slug === SLUG_TRAMO_PAGO ? DESBLOQUEO_ACTIVO : COBRO_DIRECTO_ACTIVO;
  if (!(Object.hasOwn(PRODUCTOS.wompi, slug) || slug === SLUG_SUSCRIPCION) || !(activo || vistaPrevia)) return json({ error: "no-disponible" }, 404);

  if (slug !== SLUG_SUSCRIPCION && soloPremium(slug)) return json({ error: "no-disponible" }, 404);

  const pedida = url.searchParams.get("volver") ?? "";
  const volver = /^\/(?![\/\\])[a-z0-9\-\/]*$/i.test(pedida) ? pedida : "/v2/mi-cuenta";
  const persona = await personaDe(locals);
  if (!persona) return new Response(null, { status: 302, headers: { Location: `/v2/entrar?redirect_url=${encodeURIComponent(volver)}` } });

  // Lo que todavía no está en venta solo lo puede comprar el administrador, para hacer la compra de prueba antes de abrirlo.
  if (slug !== SLUG_SUSCRIPCION && !(vistaPrevia || entregable(slug)) && !(await esAdminVerificado(persona))) return json({ error: "no-disponible" }, 404);

  // La cuenta tiene que estar en la base antes de pagar: el aviso del pago busca ahí el correo para abrir el acceso.
  // Si la base falla, el pago sigue y queda guardado hasta que la cuenta se cree.
  if (hayBaseDeDatos()) {
    try {
      await usuarioId({ clerkUserId: persona.clerkUserId, email: persona.email });
    } catch (e) {
      console.warn("[pagos] No se pudo crear la cuenta antes de pagar", e);
    }
  }

  const destino = urlDeCobro(url.searchParams.get("con") ?? "", slug, persona.email, new URL(volver, url.origin).href);
  if (!destino) return json({ error: "no-disponible" }, 404);
  return new Response(null, { status: 302, headers: { Location: destino, "Cache-Control": "no-store" } });
};
