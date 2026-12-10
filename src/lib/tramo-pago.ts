// Bloqueo del tramo de pago de la Ruta Claude (Pasos 5 a 7).
// Dos salidas: pagar (con el proveedor de src/lib/pagos/productos.ts) o canjear puntos (src/lib/puntos.ts).
// Todo lo que falta para abrir el bloqueo está apagado aquí y se enciende cuando existan:
//  - El webhook creado en el proveedor, apuntando a /api/hotmart.
//  - Los ids de producto y la dirección de pago en src/lib/pagos/productos.ts.
// Mientras tanto no se muestra precio, fecha, garantía ni preventa, y el botón de pago queda inactivo.
import { hayBaseDeDatos, sql } from "./db.ts";
import { leerSaldo, SIN_SALDO, type Saldo } from "./puntos.ts";

/** Slug del derecho que abre los Pasos 5 a 7. En pagos/productos.ts el producto apunta a este slug. */
export const SLUG_TRAMO_PAGO = "ruta-claude-tramo-pago";

/** Encendido el 10 dic 2026 por decisión de Pablo, antes de la compra de prueba. Pablo la hace en producción. */
export const DESBLOQUEO_ACTIVO = true;

export interface EstadoTramo {
  /** La persona tiene un derecho vigente sobre el tramo de pago. */
  desbloqueado: boolean;
  saldo: Saldo;
}

/** Lee el derecho y los puntos de la persona. Solo lectura. */
export const leerTramo = async (clerkUserId: string | undefined, slug: string = SLUG_TRAMO_PAGO): Promise<EstadoTramo> => {
  const base: EstadoTramo = { desbloqueado: false, saldo: SIN_SALDO };
  if (!clerkUserId || !hayBaseDeDatos()) return base;
  try {
    const db = sql();
    const [filas, saldo] = await Promise.all([
      db`select 1 from derechos d join usuarios u on u.id = d.usuario_id
         where u.clerk_user_id = ${clerkUserId} and d.contenido_slug = ${slug} and (d.hasta is null or d.hasta > now()) limit 1`,
      leerSaldo(db, clerkUserId),
    ]);
    return { desbloqueado: filas.length > 0, saldo };
  } catch (e) {
    console.warn("No se pudo leer el derecho del tramo de pago", e);
    return base;
  }
};

/** Enlace personal de invitación de quien tiene sesión. Vacío si no se puede armar. */
export const enlaceDeInvitacion = async (astro: { locals: any; url: URL }): Promise<string> => {
  if (!hayBaseDeDatos()) return "";
  try {
    const { codigoDe } = await import("./invitaciones.ts");
    const u = await astro.locals.currentUser?.();
    const email = u?.primaryEmailAddress?.emailAddress ?? u?.emailAddresses?.[0]?.emailAddress;
    const auth = typeof astro.locals.auth === "function" ? astro.locals.auth() : astro.locals.auth;
    if (auth?.userId && email) return `${astro.url.origin}/?ref=${await codigoDe({ clerkUserId: auth.userId, email })}`;
  } catch {}
  return "";
};
