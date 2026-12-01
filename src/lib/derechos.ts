// Derechos de acceso a contenido de pago: compra de Hotmart o invitaciones. 5 invitaciones desbloquean un recurso;
// para desbloquear otro se necesitan 5 invitados nuevos (regla propuesta el 1 dic 2026, por confirmar con Pablo).
import { sql } from "./db.ts";
import { INVITACIONES_REQUERIDAS } from "./invitaciones.ts";
import { asegurarUsuario, otorgarDerecho, type Persona } from "./usuarios.ts";
import { CONTENIDO_PAGO } from "../data/contenido-pago.ts";

export const tieneDerecho = async (clerkUserId: string, slug: string): Promise<boolean> => {
  const db = sql();
  const f = await db`
    select 1 from derechos d join usuarios u on u.id = d.usuario_id
    where u.clerk_user_id = ${clerkUserId} and d.contenido_slug = ${slug} and (d.hasta is null or d.hasta > now()) limit 1`;
  return !!f[0];
};

export interface EstadoInvitaciones {
  invitados: number;
  usadas: number;
  creditos: number;
  // Invitados que cuentan hacia el próximo desbloqueo, entre 0 y el total requerido.
  actual: number;
}

export const estadoInvitaciones = async (clerkUserId: string): Promise<EstadoInvitaciones> => {
  const db = sql();
  const [inv, usa] = await Promise.all([
    db`select count(*)::int as n from referidos r join usuarios u on u.id = r.aliado_id where u.clerk_user_id = ${clerkUserId}`,
    db`select count(*)::int as n from derechos d join usuarios u on u.id = d.usuario_id where u.clerk_user_id = ${clerkUserId} and d.origen = 'invitacion'`,
  ]);
  const invitados = (inv[0]?.n as number) ?? 0;
  const usadas = (usa[0]?.n as number) ?? 0;
  const creditos = Math.max(0, Math.floor(invitados / INVITACIONES_REQUERIDAS) - usadas);
  const actual = Math.max(0, Math.min(invitados - usadas * INVITACIONES_REQUERIDAS, INVITACIONES_REQUERIDAS));
  return { invitados, usadas, creditos, actual };
};

export type ResultadoDesbloqueo = "desbloqueado" | "ya-tenia" | "sin-invitaciones" | "sin-contenido";

export const desbloquearConInvitaciones = async (p: Persona, slug: string): Promise<ResultadoDesbloqueo> => {
  if (!CONTENIDO_PAGO[slug]) return "sin-contenido";
  if (await tieneDerecho(p.clerkUserId, slug)) return "ya-tenia";
  const est = await estadoInvitaciones(p.clerkUserId);
  if (est.creditos < 1) return "sin-invitaciones";
  const id = await asegurarUsuario(p);
  await otorgarDerecho(id, slug, "invitacion");
  return "desbloqueado";
};
