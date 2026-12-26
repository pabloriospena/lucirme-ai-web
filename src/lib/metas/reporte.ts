// Reportar un problema en Metas, pedido por Pablo el 26 dic 2026. El reporte llega por correo a quien administra, por
// el mismo webhook de Make de los avisos (SOLICITUDES_WEBHOOK_URL) con su propio `tipo`. Va el texto, la pantalla, la
// fecha y el correo si la persona lo deja. No van metas ni avances.
// Make necesita una ruta para `tipo: reporte_problema`. Sin ella el webhook responde bien y no llega ningún correo.
import { limpiar } from "./estado.ts";

export const MAX_REPORTE = 1000;

export interface Reporte { texto: string; correo: string; pantalla: string }

/** Lo que llega del navegador, revisado. `falta` dice qué campo corregir. */
export const leerReporte = (x: any): Reporte | { falta: "texto" | "correo" } => {
  const texto = typeof x?.texto === "string" ? x.texto.replace(/\r/g, "").trim().slice(0, MAX_REPORTE) : "";
  const correo = typeof x?.correo === "string" ? x.correo.trim().slice(0, 120) : "";
  if (texto.length < 3) return { falta: "texto" };
  if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return { falta: "correo" };
  return { texto, correo, pantalla: limpiar(x?.pantalla, 40) || "metas" };
};

export const enviarReporte = async (url: string, r: Reporte, pedir: typeof fetch = fetch, ahora = new Date()): Promise<boolean> => {
  try {
    const res = await pedir(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // `tipo` va primero y no cambia: el filtro de Make lo busca tal cual.
      body: JSON.stringify({
        tipo: "reporte_problema", producto: "Metas y propósitos", texto: r.texto, correo: r.correo, pantalla: r.pantalla,
        fecha: ahora.toLocaleString("es-CO", { timeZone: "America/Bogota", dateStyle: "long", timeStyle: "short" }),
      }),
      signal: AbortSignal.timeout(6000),
    });
    return res.ok;
  } catch {
    return false;
  }
};
