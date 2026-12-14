// Lleva al checkout de Wompi para un mes de Comparopóliza Asesor Pro. Comparopóliza manda aquí al corredor con su
// referencia cp_<corredor>_<azar>; el monto y la firma salen de esta web. No cobra nada aquí.
import type { APIRoute } from "astro";
import { urlCobroComparopoliza } from "../../../lib/pagos/comparopoliza.ts";

export const GET: APIRoute = ({ url }) => {
  const destino = urlCobroComparopoliza(url.searchParams.get("ref") ?? "", url.searchParams.get("email") ?? "");
  if (!destino) return new Response(JSON.stringify({ error: "no-disponible" }), { status: 404, headers: { "Content-Type": "application/json" } });
  return new Response(null, { status: 302, headers: { Location: destino, "Cache-Control": "no-store" } });
};
