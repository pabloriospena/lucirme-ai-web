// Punto único para crear o encontrar a la persona en la base. Al crearla por primera vez aplica las compras
// de Hotmart que quedaron pendientes con su correo.
import { sql } from "./db.ts";
import { contenidoValido } from "./progreso-db.ts";

export interface Persona {
  clerkUserId: string;
  email: string;
  // Fecha de creación de la cuenta en Clerk, en milisegundos.
  cuentaCreadaEn?: number;
}

export const asegurarContenido = async (slug: string) => {
  const c = contenidoValido(slug);
  if (!c) return false;
  const db = sql();
  await db`insert into contenidos (slug, tipo, tema) values (${c.slug}, ${c.tipo}, ${c.tema}) on conflict (slug) do nothing`;
  return true;
};

export const otorgarDerecho = async (usuarioId: string, slug: string, origen: "compra" | "invitacion", referencia?: string) => {
  if (!(await asegurarContenido(slug))) return false;
  const db = sql();
  await db`
    insert into derechos (usuario_id, contenido_slug, origen, referencia_externa)
    values (${usuarioId}, ${slug}, ${origen}, ${referencia ?? null})
    on conflict (usuario_id, contenido_slug, origen) do nothing`;
  return true;
};

export const aplicarComprasPendientes = async (usuarioId: string, email: string) => {
  const db = sql();
  const filas = await db`select transaccion, contenido_slug from compras_hotmart where lower(email) = lower(${email}) and estado = 'aprobada'`;
  for (const f of filas) await otorgarDerecho(usuarioId, f.contenido_slug as string, "compra", f.transaccion as string);
};

export const asegurarUsuario = async (p: Persona): Promise<string> => {
  const db = sql();
  const f = await db`
    insert into usuarios (clerk_user_id, email) values (${p.clerkUserId}, ${p.email})
    on conflict (clerk_user_id) do update set email = excluded.email
    returning id, (xmax = 0) as nuevo`;
  const id = f[0].id as string;
  if (f[0].nuevo) {
    try { await aplicarComprasPendientes(id, p.email); } catch {}
  }
  return id;
};
