// Quién está entrando al portal. Solo vale un correo verificado, porque el acceso se da por correo.
import { idClerk } from "./cuenta-v2.ts";
import type { Persona } from "./portal.ts";

export const personaPortal = async (locals: any): Promise<Persona | undefined> => {
  try {
    if (!idClerk(locals)) return undefined;
    const u = await locals.currentUser?.();
    const correo = u?.primaryEmailAddress;
    if (correo?.verification?.status !== "verified") return undefined;
    return { email: String(correo.emailAddress).toLowerCase() };
  } catch {
    return undefined;
  }
};
