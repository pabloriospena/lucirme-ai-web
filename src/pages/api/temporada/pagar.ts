// Vuelve a mandar a pagar algo que este navegador ya guardó (?id=). No cobra nada aquí.
import type { APIRoute } from "astro";
import { PRODUCTOS } from "../../../lib/temporada/catalogo.ts";
import { urlCobroTemporada } from "../../../lib/temporada/cobro.ts";
import { COOKIE_MIS, marcarPagado, pedidoMio } from "../../../lib/temporada/datos.ts";
import { baseLista, estadoVenta, sinCobroReal } from "../../../lib/temporada/servidor.ts";

export const prerender = false;

export const GET: APIRoute = async ({ cookies, url, redirect }) => {
  const db = await baseLista();
  const p = db && (await pedidoMio(db, cookies.get(COOKIE_MIS)?.value, url.searchParams.get("id") ?? ""));
  if (!db || !p) return redirect("/", 303);
  const listo = `${PRODUCTOS[p.producto].base}/listo`;
  if (p.estado !== "sin-pagar" || estadoVenta(p.producto) !== "abierta") return redirect(listo, 303);
  if (sinCobroReal()) {
    await marcarPagado(db, p.id, `previa_${p.id}`, 0);
    return redirect(listo, 303);
  }
  return redirect(urlCobroTemporada(p, new URL(listo, url.origin).href) ?? `${listo}?pago=no`, 303);
};
