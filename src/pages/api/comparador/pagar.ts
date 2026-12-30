// Manda a pagar en Wompi un comparativo ya armado (?c=). No cobra nada aquí.
import type { APIRoute } from "astro";
import { medirSalida, urlCobroServicio } from "../../../lib/autoservicio/cobro.ts";
import { personaDe } from "../../../lib/cuenta-peticion.ts";
import { RUTA_ENTRAR } from "../../../lib/cuenta-v2.ts";
import { hayBaseDeDatos } from "../../../lib/db.ts";
import { usuarioId } from "../../../lib/progreso-db.ts";

export const prerender = false;

export const GET: APIRoute = async ({ locals, url, redirect }) => {
  const pagina = "/comparador-proveedores/crear";
  const persona = await personaDe(locals).catch(() => undefined);
  if (!persona) return redirect(`${RUTA_ENTRAR}?redirect_url=${encodeURIComponent(pagina)}`);
  if (!hayBaseDeDatos()) return redirect(`${pagina}?pago=no`);
  const c = url.searchParams.get("c") ?? "";
  const id = await usuarioId(persona);
  const destino = urlCobroServicio({
    servicio: "comparativo", tipo: "uno", usuarioId: id, resultadoId: c,
    email: persona.email, volver: new URL(pagina, url.origin).href,
  });
  if (destino) await medirSalida("comparativo", "uno", id, persona.email);
  return redirect(destino ?? `${pagina}?pago=no&c=${encodeURIComponent(c)}`);
};
