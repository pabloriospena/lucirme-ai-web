// Manda a pagar en Wompi un contrato ya leído (?c=). No cobra nada aquí.
import type { APIRoute } from "astro";
import { medirSalida, urlCobroServicio } from "../../../lib/autoservicio/cobro.ts";
import { personaDe } from "../../../lib/cuenta-peticion.ts";
import { RUTA_ENTRAR } from "../../../lib/cuenta-v2.ts";
import { hayBaseDeDatos } from "../../../lib/db.ts";
import { usuarioId } from "../../../lib/progreso-db.ts";

export const prerender = false;

export const GET: APIRoute = async ({ locals, url, redirect }) => {
  const pagina = "/arriendo-al-dia/crear";
  const persona = await personaDe(locals).catch(() => undefined);
  if (!persona) return redirect(`${RUTA_ENTRAR}?redirect_url=${encodeURIComponent(pagina)}`);
  if (!hayBaseDeDatos()) return redirect(`${pagina}?pago=no`);
  const c = url.searchParams.get("c") ?? "";
  const id = await usuarioId(persona);
  const destino = urlCobroServicio({
    servicio: "arriendo", tipo: "uno", usuarioId: id, resultadoId: c,
    email: persona.email, volver: new URL(pagina, url.origin).href,
  });
  if (destino) await medirSalida("arriendo", "uno", id, persona.email);
  return redirect(destino ?? `${pagina}?pago=no&c=${encodeURIComponent(c)}`);
};
