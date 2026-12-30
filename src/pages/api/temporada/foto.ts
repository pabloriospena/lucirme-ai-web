// Entrega una foto. Con el enlace (?t=) solo si está pagado y vigente. Con la llave del navegador (?id=) también antes.
import type { APIRoute } from "astro";
import { aportesDe, COOKIE_MIS, pedidoMio, pedidoPorToken, vigente } from "../../../lib/temporada/datos.ts";
import { hayFotos, leerFoto } from "../../../lib/temporada/fotos.ts";
import { baseLista } from "../../../lib/temporada/servidor.ts";

export const prerender = false;

const no = () => new Response("No encontrada.", { status: 404, headers: { "Cache-Control": "no-store" } });

export const GET: APIRoute = async ({ cookies, url }) => {
  const db = await baseLista();
  if (!db || !hayFotos()) return no();
  const token = url.searchParams.get("t");
  const pedido = token
    ? await pedidoPorToken(db, token).then((p) => (vigente(p) ? p : undefined))
    : await pedidoMio(db, cookies.get(COOKIE_MIS)?.value, url.searchParams.get("id") ?? "");
  const n = url.searchParams.get("n") ?? "";
  if (!pedido) return no();
  // n es el número de una foto del pedido, o a-<clave> para la de un mensaje de la familia.
  const esPropia = /^\d$/.test(n) && Number(n) < pedido.fotos;
  const esAporte = !esPropia && (await aportesDe(db, pedido.id)).some((a) => a.foto && n === `a-${a.clave}`);
  if (!esPropia && !esAporte) return no();
  const stream = await leerFoto(pedido.id, n).catch(() => undefined);
  if (!stream) return no();
  return new Response(stream as ReadableStream, {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=3600", "X-Robots-Tag": "noindex", "X-Content-Type-Options": "nosniff" },
  });
};
