// Lleva a pagar Premium a quien tiene sesión (Personas, corte B). No cobra nada aquí.
// ?con=wompi&meses=1|3|12 en pesos, ?con=polar en dólares. Sin sesión pasa por Entrar y vuelve a /premium.
// ?plan=plus&con=wompi&meses=1|12 es Premium Plus. En vista previa no sale a pagar: el aviso de Wompi llega a la web
// publicada, que todavía no conoce Plus, y se cobraría sin abrir nada.
import type { APIRoute } from "astro";
import { json, personaDe } from "../../../lib/cuenta-peticion.ts";
import { usuarioId } from "../../../lib/progreso-db.ts";
import { hayBaseDeDatos } from "../../../lib/db.ts";
import { MESES_PREMIUM, referenciaPremium, urlPolarPremium, urlWompiPremium, type MesesPremium } from "../../../lib/premium.ts";
import { MESES_PLUS, referenciaPlus, urlWompiPlus, type MesesPlus } from "../../../lib/premium-plus.ts";
import { enVistaPrevia } from "../../../data/en-venta.ts";

export const GET: APIRoute = async ({ url, locals }) => {
  const con = url.searchParams.get("con") ?? "";
  const meses = Number(url.searchParams.get("meses") ?? "1");
  const persona = await personaDe(locals);
  if (!persona) return new Response(null, { status: 302, headers: { Location: `/v2/entrar?redirect_url=${encodeURIComponent("/premium")}` } });
  let destino: string | null = null;
  if (url.searchParams.get("plan") === "plus") {
    if (enVistaPrevia()) return new Response(null, { status: 302, headers: { Location: "/premium?moneda=COP&plus=pronto#plus", "Cache-Control": "no-store" } });
    if (con === "wompi" && MESES_PLUS.includes(meses as MesesPlus) && hayBaseDeDatos()) {
      const id = await usuarioId({ clerkUserId: persona.clerkUserId, email: persona.email });
      destino = urlWompiPlus(referenciaPlus(id, meses as MesesPlus), persona.email, new URL("/v2/mi-cuenta/premium", url.origin).href);
    }
  } else if (con === "polar") destino = urlPolarPremium(persona.email);
  else if (con === "wompi" && MESES_PREMIUM.includes(meses as MesesPremium) && hayBaseDeDatos()) {
    const id = await usuarioId({ clerkUserId: persona.clerkUserId, email: persona.email });
    // Wompi vuelve con ?id=<transacción> a Mi suscripción, que espera el aviso.
    destino = urlWompiPremium(referenciaPremium(id, meses as MesesPremium), persona.email, new URL("/v2/mi-cuenta/premium", url.origin).href);
  }
  if (!destino) return json({ error: "no-disponible" }, 404);
  return new Response(null, { status: 302, headers: { Location: destino, "Cache-Control": "no-store" } });
};
