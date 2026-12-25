// Aviso por correo de cada solicitud de patrocinio. La web le pega a un webhook de Make (variable
// SOLICITUDES_WEBHOOK_URL) y Make manda el correo a quien administra. Va lo mínimo: la marca, qué pide y el panel.
// Sin la variable o en vista previa no se envía nada. Un fallo nunca tumba el formulario: la solicitud ya quedó guardada.
import { enVistaPrevia } from "../data/en-venta.ts";

const PANEL = { camino: "https://lucirme.com/equipo/patrocinios", descubre: "https://lucirme.com/equipo/pruebas" } as const;

export const urlAvisoSolicitudes = () => (process.env.SOLICITUDES_WEBHOOK_URL || "").trim();

export const avisarSolicitud = async (
  s: { clase: keyof typeof PANEL; marca: string; detalle: string }, pedir: typeof fetch = fetch,
): Promise<boolean> => {
  const url = urlAvisoSolicitudes();
  if (!url || enVistaPrevia()) return false;
  try {
    const r = await pedir(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tipo: "solicitud_patrocinio", clase: s.clase, marca: s.marca, detalle: s.detalle, panel: PANEL[s.clase] }),
      signal: AbortSignal.timeout(4000),
    });
    if (!r.ok) console.warn("[aviso-solicitud] Make respondió", r.status);
    return r.ok;
  } catch (e) {
    console.warn("[aviso-solicitud] No se pudo avisar", (e as Error).name);
    return false;
  }
};
