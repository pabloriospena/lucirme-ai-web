// Prueba temporal, solo al construir una vista previa: pasa unas notas inventadas por la IA real y lo deja en el
// registro de construcción. Esta rama no se une a main.
import type { APIRoute } from "astro";
import { pedirIA } from "../lib/laboratorios-ia.ts";
import { mensajeDe, normalizar, SISTEMA } from "../lib/propuesta/propuesta.ts";

export const prerender = true;

export const GET: APIRoute = async () => {
  if (process.env.VERCEL_ENV === "preview") {
    const notas = "Hablé con la dueña de una panadería. Quiere una página con el menú y un botón para pedir por WhatsApp. Las fotos las pone ella. La necesita en tres semanas. Le dije que queda en 1.800.000, la mitad al empezar. Preguntó si también le manejo el Instagram y le dije que eso no.";
    const inicio = Date.now();
    const propuesta = normalizar(await pedirIA(SISTEMA, mensajeDe(notas, "Estudio de prueba")));
    console.log("PRUEBA_IA", Date.now() - inicio, JSON.stringify(propuesta));
  }
  return new Response("{}");
};
