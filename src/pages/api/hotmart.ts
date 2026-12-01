// Aviso de compra de Hotmart (webhook). Hotmart lo envía con la clave secreta en la cabecera X-HOTMART-HOTTOK.
// Compra aprobada: la persona recibe el derecho al recurso. Si aún no tiene cuenta, queda pendiente hasta que la cree.
// Reembolso o contracargo: se retira el derecho. Los productos que no están en src/data/hotmart.ts se ignoran.
import type { APIRoute } from "astro";
import { timingSafeEqual } from "node:crypto";
import { hayBaseDeDatos, sql } from "../../lib/db.ts";
import { otorgarDerecho } from "../../lib/usuarios.ts";
import { PRODUCTOS_HOTMART } from "../../data/hotmart.ts";

const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

const claveValida = (recibida: string | null) => {
  const esperada = process.env.HOTMART_HOTTOK || (import.meta as any).env?.HOTMART_HOTTOK;
  if (!esperada || !recibida) return false;
  const a = Buffer.from(recibida);
  const b = Buffer.from(esperada);
  return a.length === b.length && timingSafeEqual(a, b);
};

const APROBADOS = ["PURCHASE_APPROVED", "PURCHASE_COMPLETE"];
const REVERTIDOS = ["PURCHASE_REFUNDED", "PURCHASE_CHARGEBACK", "PURCHASE_CANCELED"];

export const POST: APIRoute = async ({ request }) => {
  const esperada = process.env.HOTMART_HOTTOK || (import.meta as any).env?.HOTMART_HOTTOK;
  if (!esperada) return json({ error: "sin-clave-configurada" }, 503);
  if (!claveValida(request.headers.get("x-hotmart-hottok"))) return json({ error: "no-autorizado" }, 401);
  if (!hayBaseDeDatos()) return json({ error: "sin-base" }, 503);

  const cuerpo: any = await request.json().catch(() => null);
  const evento: string = cuerpo?.event ?? "";
  const productoId = String(cuerpo?.data?.product?.id ?? "");
  const email: string = (cuerpo?.data?.buyer?.email ?? "").trim();
  const transaccion: string = String(cuerpo?.data?.purchase?.transaction ?? "");
  if (!evento || !productoId || !email || !transaccion) return json({ ok: true, ignorado: "datos-incompletos" });

  const slug = PRODUCTOS_HOTMART[productoId];
  if (!slug) return json({ ok: true, ignorado: "producto-sin-contenido" });

  const db = sql();
  if (APROBADOS.includes(evento)) {
    await db`
      insert into compras_hotmart (transaccion, email, contenido_slug) values (${transaccion}, ${email}, ${slug})
      on conflict (transaccion) do update set estado = 'aprobada', actualizado_at = now()`;
    const u = await db`select id from usuarios where lower(email) = lower(${email}) limit 1`;
    if (u[0]) await otorgarDerecho(u[0].id as string, slug, "compra", transaccion);
    return json({ ok: true, estado: u[0] ? "desbloqueado" : "pendiente-de-cuenta" });
  }
  if (REVERTIDOS.includes(evento)) {
    await db`update compras_hotmart set estado = 'reembolsada', actualizado_at = now() where transaccion = ${transaccion}`;
    await db`delete from derechos where origen = 'compra' and referencia_externa = ${transaccion}`;
    return json({ ok: true, estado: "retirado" });
  }
  return json({ ok: true, ignorado: "evento-sin-accion" });
};
