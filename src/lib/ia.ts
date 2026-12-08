// Modelo y protección de las rutas que llaman a la IA.
// El modelo se cambia sin desplegar código con la variable GROQ_MODELO.
import { contar } from "./limite.ts";

export const MODELO_GROQ = (process.env.GROQ_MODELO || "openai/gpt-oss-120b").trim();

// gpt-oss razona antes de responder. Con poco razonamiento responde más rápido.
export const OPCIONES_GROQ = MODELO_GROQ.includes("gpt-oss") ? { reasoning_effort: "low" as const } : {};

// Holgado a propósito: en un taller muchas personas salen por la misma IP.
const LIMITE_MINUTO = 20;
const LIMITE_DIA = 200;
const MAX_CUERPO = 40_000;

const rechazo = (error: string, status: number) =>
  new Response(JSON.stringify({ error }), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

/** Devuelve una respuesta de rechazo, o null si la petición puede seguir. */
export async function frenarAbuso(request: Request, ruta: string): Promise<Response | null> {
  const cuerpo = await request.clone().text();
  if (cuerpo.length > MAX_CUERPO) return rechazo("El texto es demasiado largo.", 413);

  const ip = (request.headers.get("x-forwarded-for") || "anon").split(",")[0].trim();
  if ((await contar(`ia:${ruta}:m:${ip}`, 60)) > LIMITE_MINUTO || (await contar(`ia:${ruta}:d:${ip}`, 86400)) > LIMITE_DIA) {
    return rechazo("Hiciste muchas solicitudes seguidas. Intenta de nuevo en un rato.", 429);
  }
  return null;
}
