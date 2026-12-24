// Prueba temporal, solo en vista previa: pasa unas notas inventadas por la IA real. Esta rama no se une a main.
import type { APIRoute } from "astro";
import { json } from "../../lib/cuenta-peticion.ts";
import { enVistaPrevia } from "../../data/en-venta.ts";
import { pedirIA } from "../../lib/laboratorios-ia.ts";
import { mensajeDe, normalizar, SISTEMA } from "../../lib/propuesta/propuesta.ts";

export const prerender = false;

export const GET: APIRoute = async () => {
  if (!enVistaPrevia()) return json({ error: "no-valido" }, 404);
  const notas = "Hablé con la dueña de una panadería. Quiere una página con el menú y un botón para pedir por WhatsApp. Las fotos las pone ella. La necesita en tres semanas. Le dije que queda en 1.800.000, la mitad al empezar. Preguntó si también le manejo el Instagram y le dije que eso no.";
  const inicio = Date.now();
  const propuesta = normalizar(await pedirIA(SISTEMA, mensajeDe(notas, "Estudio de prueba")));
  return json({ ms: Date.now() - inicio, propuesta });
};
