// Quien armó la tarjeta quita un mensaje. Solo desde el navegador que tiene la llave.
import type { APIRoute } from "astro";
import { PRODUCTOS } from "../../../lib/temporada/catalogo.ts";
import { COOKIE_MIS, pedidoMio, quitarAporte } from "../../../lib/temporada/datos.ts";
import { borrarFotos, hayFotos } from "../../../lib/temporada/fotos.ts";
import { baseLista } from "../../../lib/temporada/servidor.ts";

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies, redirect }) => {
  const form = await request.formData().catch(() => undefined);
  const db = await baseLista();
  const p = db && form && (await pedidoMio(db, cookies.get(COOKIE_MIS)?.value, String(form.get("id") ?? "")));
  if (!db || !form || !p) return redirect("/", 303);
  const clave = String(form.get("clave") ?? "");
  const [quitado] = await quitarAporte(db, p.id, clave);
  if (quitado?.foto && hayFotos()) await borrarFotos(p.id, [`a-${clave}`]).catch((e) => console.warn("[temporada] foto sin borrar", e));
  return redirect(`${PRODUCTOS[p.producto].base}/listo`, 303);
};
