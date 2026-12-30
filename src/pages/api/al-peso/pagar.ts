// Manda a pagar en Wompi un mes de Al Peso. No cobra nada aquí y no se renueva solo.
import type { APIRoute } from "astro";
import { medirSalida, urlCobroServicio } from "../../../lib/autoservicio/cobro.ts";
import { personaDe } from "../../../lib/cuenta-peticion.ts";
import { RUTA_ENTRAR } from "../../../lib/cuenta-v2.ts";
import { hayBaseDeDatos } from "../../../lib/db.ts";
import { usuarioId } from "../../../lib/progreso-db.ts";

export const prerender = false;

export const GET: APIRoute = async ({ locals, url, redirect }) => {
  const pagina = "/al-peso/tablero";
  const persona = await personaDe(locals).catch(() => undefined);
  if (!persona) return redirect(`${RUTA_ENTRAR}?redirect_url=${encodeURIComponent(pagina)}`);
  if (!hayBaseDeDatos()) return redirect(`${pagina}?pago=no`);
  const id = await usuarioId(persona);
  const destino = urlCobroServicio({
    servicio: "alpeso", tipo: "mes", usuarioId: id, email: persona.email, volver: new URL(pagina, url.origin).href,
  });
  if (destino) await medirSalida("alpeso", "mes", id, persona.email);
  return redirect(destino ?? `${pagina}?pago=no`);
};
