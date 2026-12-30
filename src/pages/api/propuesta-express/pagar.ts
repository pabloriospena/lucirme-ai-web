// Manda a pagar en Wompi una propuesta suelta (?tipo=uno&id=) o un mes de plan (?tipo=mes). No cobra nada aquí.
import type { APIRoute } from "astro";
import { personaDe } from "../../../lib/cuenta-peticion.ts";
import { hayBaseDeDatos } from "../../../lib/db.ts";
import { usuarioId } from "../../../lib/progreso-db.ts";
import { RUTA_ENTRAR } from "../../../lib/cuenta-v2.ts";
import { medirSalida, urlCobroServicio } from "../../../lib/autoservicio/cobro.ts";
import { SERVICIO } from "../../../lib/propuesta/propuesta.ts";

export const prerender = false;

export const GET: APIRoute = async ({ locals, url, redirect }) => {
  const persona = await personaDe(locals).catch(() => undefined);
  if (!persona) return redirect(`${RUTA_ENTRAR}?redirect_url=${encodeURIComponent("/propuesta-express/crear")}`);
  if (!hayBaseDeDatos()) return redirect("/propuesta-express/crear?pago=no");
  const tipo = url.searchParams.get("tipo") === "mes" ? "mes" : "uno";
  const id = await usuarioId(persona);
  const destino = urlCobroServicio({
    servicio: SERVICIO, tipo, usuarioId: id, resultadoId: url.searchParams.get("id") ?? undefined,
    email: persona.email, volver: new URL("/propuesta-express/crear", url.origin).href,
  });
  if (destino) await medirSalida(SERVICIO, tipo, id, persona.email);
  return redirect(destino ?? "/propuesta-express/crear?pago=no");
};
