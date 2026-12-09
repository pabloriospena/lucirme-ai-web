// Lleva a pagar a quien tiene sesión, con el correo de su cuenta. No cobra nada aquí.
import type { APIRoute } from "astro";
import { json, personaDe } from "../../../lib/cuenta-peticion.ts";
import { COBRO_DIRECTO_ACTIVO, centavosDe, nuevaReferencia, urlDeCobro } from "../../../lib/pagos/cobro.ts";
import { hayBaseDeDatos, sql } from "../../../lib/db.ts";
import { usuarioId } from "../../../lib/progreso-db.ts";
import { canjeDisponible, parcialDe, reservar } from "../../../lib/puntos.ts";
import { PRODUCTOS } from "../../../lib/pagos/productos.ts";
import { DESBLOQUEO_ACTIVO, SLUG_TRAMO_PAGO } from "../../../lib/tramo-pago.ts";

export const GET: APIRoute = async ({ url, locals }) => {
  // En producción no se cobra hasta que el desbloqueo esté encendido.
  const vistaPrevia = process.env.VERCEL_ENV === "preview" || import.meta.env.DEV;
  const slug = url.searchParams.get("producto") ?? "";
  const activo = slug === SLUG_TRAMO_PAGO ? DESBLOQUEO_ACTIVO : COBRO_DIRECTO_ACTIVO;
  if (!Object.hasOwn(PRODUCTOS.wompi, slug) || !(activo || vistaPrevia)) return json({ error: "no-disponible" }, 404);

  const pedida = url.searchParams.get("volver") ?? "";
  const volver = /^\/(?![\/\\])[a-z0-9\-\/]*$/i.test(pedida) ? pedida : "/v2/mi-cuenta";
  const persona = await personaDe(locals);
  if (!persona) return new Response(null, { status: 302, headers: { Location: `/v2/entrar?redirect_url=${encodeURIComponent(volver)}` } });

  const con = url.searchParams.get("con") ?? "";
  const destinoVuelta = new URL(volver, url.origin).href;
  // Pago parcial: los puntos se reservan antes de mandar a pagar y se gastan cuando el pago llega aprobado.
  if (url.searchParams.get("puntos") === "1") {
    const parcial = parcialDe(slug);
    const completo = centavosDe(slug);
    if (!canjeDisponible() || con !== "wompi" || !parcial || !completo || !hayBaseDeDatos()) return json({ error: "no-disponible" }, 404);
    const centavos = Math.round(completo * parcial.fraccion);
    const referencia = nuevaReferencia(slug);
    const id = await usuarioId(persona);
    const reparto = await reservar(sql(), { id, clerkUserId: persona.clerkUserId }, slug, referencia, centavos);
    if (!reparto) return json({ error: "puntos-insuficientes" }, 409);
    const aqui = urlDeCobro(con, slug, persona.email, destinoVuelta, { referencia, centavos });
    if (!aqui) return json({ error: "no-disponible" }, 404);
    return new Response(null, { status: 302, headers: { Location: aqui, "Cache-Control": "no-store" } });
  }
  const destino = urlDeCobro(con, slug, persona.email, destinoVuelta);
  if (!destino) return json({ error: "no-disponible" }, 404);
  return new Response(null, { status: 302, headers: { Location: destino, "Cache-Control": "no-store" } });
};
