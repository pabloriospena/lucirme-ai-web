// Correo de invitación de Clerk para LuciRMe Teams (decisión 7 de la definición: Clerk manda las invitaciones).
// Apagado por defecto: solo envía con EQUIPO_INVITAR_CORREO=1 en Vercel, que se enciende con el sí de Pablo.
// Apagado, la persona queda en el equipo igual y el líder comparte el enlace, como hasta ahora.
import { clerkClient } from "@clerk/astro/server";
import type { Envio } from "./equipo-personas.ts";

export const correoEncendido = () => process.env.EQUIPO_INVITAR_CORREO === "1";

export const enviarInvitacion = (contexto: any, equipoId: string) => async (correo: string): Promise<Envio> => {
  if (!correoEncendido()) return "sin-envio";
  // El enlace del correo abre el registro con el ticket de Clerk y después lleva al equipo.
  const destino = `/equipo/${equipoId}`;
  const redirectUrl = new URL(`/sign-up?redirect_url=${encodeURIComponent(destino)}`, contexto.url).href;
  try {
    await clerkClient(contexto).invitations.createInvitation({ emailAddress: correo, redirectUrl, notify: true });
    return "enviada";
  } catch (e: any) {
    const codigo = String(e?.errors?.[0]?.code ?? "");
    // Si ya tiene cuenta en LuciRMe AI, Clerk no manda invitación: entra directo con su correo.
    if (codigo.includes("identifier_exists")) return "ya-tiene-cuenta";
    // Ya tenía una invitación pendiente: no se manda otra.
    if (codigo.includes("duplicate")) return "enviada";
    return "error";
  }
};
