// Navegador de la invitación tras un resultado: el código de quien tiene cuenta, compartir y medir.
import { enlaceInvitar, type LugarInvitacion } from "../lib/invitacion-resultado.ts";

let pedido: Promise<string | undefined> | undefined;

/** El código de invitación. Se pide al mostrar la tarjeta, para que al tocar el botón ya esté. */
export const pedirCodigo = () =>
  (pedido ??= fetch("/api/invitacion")
    .then((r) => (r.ok ? r.json() : undefined))
    .then((d) => (typeof d?.codigo === "string" ? (d.codigo as string) : undefined))
    .catch(() => undefined));

export const medirInvitacion = (evento: "invitacion_vista" | "invitacion_tocada", lugar: LugarInvitacion, conCuenta: boolean) =>
  (window as any).posthog?.capture(evento, { lugar, con_cuenta: conCuenta });

/** Abre el menú de compartir del celular. Donde no existe, copia el mensaje con el enlace. */
export async function compartirInvitacion(o: { ruta: string; lugar: LugarInvitacion; codigo?: string; mensaje: string }): Promise<"compartido" | "copiado" | "cancelado" | string> {
  const url = enlaceInvitar(location.origin, o.ruta, o.lugar, o.codigo);
  if (navigator.share) {
    try {
      await navigator.share({ text: o.mensaje, url });
      return "compartido";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "cancelado";
    }
  }
  const texto = `${o.mensaje} ${url}`;
  try {
    await navigator.clipboard.writeText(texto);
    return "copiado";
  } catch {
    // Sin permiso para copiar: se muestra para copiarlo a mano.
    return texto;
  }
}
