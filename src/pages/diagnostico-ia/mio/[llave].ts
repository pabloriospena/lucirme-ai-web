// El enlace privado al informe: deja la llave en una cookie y manda al informe sin la llave en la dirección,
// para que no quede en la medición.
import type { APIRoute } from "astro";
import { conLlave, COOKIE_LLAVES, sumarLlave } from "../../../lib/diagnostico-ia/datos.ts";
import { base } from "../../../lib/diagnostico-ia/pagina.ts";

export const prerender = false;

export const GET: APIRoute = async ({ params, cookies, url, redirect }) => {
  const [slug, llave] = String(params.llave ?? "").split(".");
  const db = await base();
  const antes = cookies.get(COOKIE_LLAVES)?.value;
  const valida = db && slug && llave && (await conLlave(db, slug, `${slug}.${llave}`));
  if (!valida) return redirect("/diagnostico-ia/informe", 302);
  cookies.set(COOKIE_LLAVES, sumarLlave(antes, slug, llave), { path: "/", httpOnly: true, sameSite: "lax", secure: url.protocol === "https:", maxAge: 60 * 60 * 24 * 400 });
  return redirect(`/diagnostico-ia/informe?d=${slug}`, 302);
};
