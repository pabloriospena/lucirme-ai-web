// Aviso por correo de los patrocinios, de Los primeros 10 y de la Convocatoria abierta: cada solicitud y cada pago. La web le pega a un webhook
// de Make (variable SOLICITUDES_WEBHOOK_URL) y Make manda el correo a quien administra. Va lo mínimo: la marca, qué pasó
// y el panel. Sin la variable o en vista previa no se envía nada. Un fallo nunca tumba la solicitud ni el aviso de pago.
import { enVistaPrevia } from "../data/en-venta.ts";

const PANEL = {
  camino: "https://lucirme.com/equipo/patrocinios", descubre: "https://lucirme.com/equipo/pruebas",
  impulsor: "https://lucirme.com/sesiones/admin#impulsores", convocatoria: "https://lucirme.com/sesiones/admin#convocatoria",
} as const;

export const urlAvisoSolicitudes = () => (process.env.SOLICITUDES_WEBHOOK_URL || "").trim();

export const avisarSolicitud = async (
  s: { clase: keyof typeof PANEL; marca: string; detalle: string; asunto?: string; titular?: string }, pedir: typeof fetch = fetch,
): Promise<boolean> => {
  const url = urlAvisoSolicitudes();
  if (!url || enVistaPrevia()) return false;
  try {
    const r = await pedir(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // `tipo` va primero y no cambia: el filtro de Make lo busca tal cual.
      body: JSON.stringify({
        tipo: "solicitud_patrocinio", clase: s.clase, marca: s.marca, detalle: s.detalle, panel: PANEL[s.clase],
        ...(s.asunto ? { asunto: s.asunto } : {}), ...(s.titular ? { titular: s.titular } : {}),
      }),
      signal: AbortSignal.timeout(4000),
    });
    if (!r.ok) console.warn("[aviso-solicitud] Make respondió", r.status);
    return r.ok;
  } catch (e) {
    console.warn("[aviso-solicitud] No se pudo avisar", (e as Error).name);
    return false;
  }
};
