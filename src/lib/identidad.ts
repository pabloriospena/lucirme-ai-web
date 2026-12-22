// Une lo que mide el navegador con lo que mide el servidor: los dos usan el id de la cuenta en Neon, nunca el correo
// (Notion, Growth, 21 dic 2026). Solo lee: si la cuenta todavía no está en la base, no se identifica.
import type { Db } from "./cuenta-datos.ts";

const recuerdo = new Map<string, string>();

export const idDeMedicion = async (db: Db, clerkUserId: string): Promise<string> => {
  const ya = recuerdo.get(clerkUserId);
  if (ya) return ya;
  const [u] = await db`select id from usuarios where clerk_user_id = ${clerkUserId}`;
  const id = (u?.id as string | undefined) ?? "";
  if (id) recuerdo.set(clerkUserId, id);
  return id;
};
