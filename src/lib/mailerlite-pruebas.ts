// Avisos de proyectos nuevos en LuciRMe Descubre: quien marca la casilla entra al grupo Pruebas · avisos de MailerLite
// y quien la desmarca sale del grupo sin borrarse. Sin MAILERLITE_GROUP_PRUEBAS no se envía nada, y la casilla queda
// guardada en la base para sumarla cuando el grupo exista. El campo proyecto_prueba hay que crearlo en MailerLite.
import type { Db } from "./cuenta-datos.ts";

const ML = "https://connect.mailerlite.com/api/subscribers";

const config = () => ({
  apiKey: (process.env.MAILERLITE_API_KEY || process.env.MAILERLITE_API_TOKEN || "").trim(),
  grupo: process.env.MAILERLITE_GROUP_PRUEBAS?.trim() ?? "",
});

export const sincronizarAviso = async (
  db: Db,
  p: { usuarioId: string; email: string; proyecto?: string },
  enviar: typeof fetch = fetch,
): Promise<"enviado" | "sin-config"> => {
  const { apiKey, grupo } = config();
  if (!apiKey || !grupo) return "sin-config";
  const [u] = await db`select origen_utm_source from usuarios where id = ${p.usuarioId}`;
  const [ruta] = await db`select segmento from rutas_personas where usuario_id = ${p.usuarioId}`.catch(() => []);
  const fields: Record<string, string> = {};
  if (p.proyecto) fields.proyecto_prueba = p.proyecto;
  if (u?.origen_utm_source) fields.utm_source_ruta_web = u.origen_utm_source as string;
  if (ruta?.segmento) fields.segmento_ruta_web = ruta.segmento as string;
  const r = await enviar(ML, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ email: p.email, groups: [grupo], fields }),
  });
  if (!r.ok) throw new Error(`MailerLite ${r.status}`);
  return "enviado";
};

export const quitarDeAvisos = async (email: string, enviar: typeof fetch = fetch): Promise<"quitado" | "no-existe" | "sin-config"> => {
  const { apiKey, grupo } = config();
  if (!apiKey || !grupo) return "sin-config";
  const cabeceras = { Authorization: `Bearer ${apiKey}`, Accept: "application/json" };
  const r = await enviar(`${ML}/${encodeURIComponent(email)}`, { headers: cabeceras });
  if (r.status === 404) return "no-existe";
  if (!r.ok) throw new Error(`MailerLite ${r.status}`);
  const id = (await r.json())?.data?.id;
  if (!id) return "no-existe";
  const d = await enviar(`${ML}/${id}/groups/${grupo}`, { method: "DELETE", headers: cabeceras });
  if (!d.ok && d.status !== 404) throw new Error(`MailerLite ${d.status}`);
  return "quitado";
};
