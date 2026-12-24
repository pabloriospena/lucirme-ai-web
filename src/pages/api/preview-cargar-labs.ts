// Solo para cargar en la base de vista previa el texto de los laboratorios de camino. Rama de un solo uso, no va a main.
import type { APIRoute } from "astro";
import { json } from "../../lib/cuenta-peticion.ts";
import { sql } from "../../lib/db.ts";
import { CAMINOS_CON_LAB } from "../../data/labs-camino.ts";

export const prerender = false;
const esVistaPrevia = () => process.env.VERCEL_ENV === "preview";

export const GET: APIRoute = () => esVistaPrevia()
  ? new Response(`<!doctype html><meta charset="utf-8"><title>Cargar laboratorios en vista previa</title>
<input type="file" id="f" aria-label="Archivo de laboratorios"><p id="e">Sin cargar</p>
<script>document.getElementById("f").addEventListener("change", async (ev) => {
  const e = document.getElementById("e"); e.textContent = "Cargando";
  const r = await fetch(location.pathname, { method: "POST", headers: { "Content-Type": "application/json" }, body: await ev.target.files[0].text() });
  e.textContent = r.status + " " + (await r.text());
});</script>`, { headers: { "Content-Type": "text/html; charset=utf-8" } })
  : new Response(null, { status: 404 });

export const POST: APIRoute = async ({ request }) => {
  if (!esVistaPrevia()) return new Response(null, { status: 404 });
  const labs = (await request.json()) as Record<string, { titulo: string }>;
  const db = sql();
  let n = 0;
  for (const [camino, lab] of Object.entries(labs)) {
    if (!CAMINOS_CON_LAB.includes(camino)) return json({ error: "camino " + camino }, 400);
    await db`insert into contenido_pago (slug, titulo, secciones, publicado) values (${"lab-" + camino}, ${lab.titulo}, ${JSON.stringify([lab])}::jsonb, true)
      on conflict (slug) do update set titulo = excluded.titulo, secciones = excluded.secciones, publicado = true, actualizado_at = now()`;
    n++;
  }
  return json({ cargados: n });
};
