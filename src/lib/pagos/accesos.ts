// Compras y accesos. No sabe nada de ningún proveedor: solo de eventos ya leídos.
// Nada se borra: una devolución cierra el acceso con la fecha en derechos.hasta.
import type { EventoPago } from "./tipos.ts";
import { SLUG_SUSCRIPCION, type Producto } from "./productos.ts";
import { RECURSOS, type Recurso } from "../../data/recursos.ts";
import { extrasDe } from "../../data/caminos-pago.ts";

type Db = (partes: TemplateStringsArray, ...valores: unknown[]) => Promise<any[]>;

// Un pago puede abrir varias piezas del mismo camino (caminos-pago.ts). Todas quedan con la misma referencia.
const otorgarCamino = async (db: Db, usuario: string, slug: string, referencia: string) => {
  await otorgar(db, usuario, slug, referencia);
  for (const extra of extrasDe(slug)) {
    await db`insert into contenidos (slug, tipo) values (${extra}, 'guia') on conflict (slug) do nothing`;
    await otorgar(db, usuario, extra, referencia);
  }
};

const otorgar = async (db: Db, usuario: string, slug: string, referencia: string) => {
  await db`
    insert into derechos (usuario_id, contenido_slug, origen, referencia_externa)
    values (${usuario}, ${slug}, 'compra', ${referencia})
    on conflict (usuario_id, contenido_slug, origen) do update set hasta = null, referencia_externa = excluded.referencia_externa`;
};

// La suscripción abre todo el contenido de pago de la web. Al renovarse cada mes se vuelve a aplicar,
// así entra lo que se haya sumado. Al cancelarse se cierra con la fecha en derechos.hasta. Nada se borra.
const TIPO_DE_FORMATO: Record<Recurso["formato"], "guia" | "clase" | "curso" | "ruta" | "herramienta"> = {
  Camino: "ruta", "Guía": "guia", Herramienta: "herramienta", Clase: "clase", Prompts: "guia",
};
// El tramo de pago de la Ruta Claude no está en el índice de recursos, pero también es de pago.
export const contenidoDePago = (): { slug: string; tipo: "guia" | "clase" | "curso" | "ruta" | "herramienta" }[] => [
  ...RECURSOS.filter((r) => r.acceso === "de-pago").map((r) => ({ slug: r.slug, tipo: TIPO_DE_FORMATO[r.formato] })),
  { slug: "ruta-claude-tramo-pago", tipo: "ruta" },
  { slug: "kit-evidencia", tipo: "guia" },
  { slug: "guia-notebooklm", tipo: "guia" },
  { slug: "plan-carrera-8-semanas", tipo: "guia" },
  { slug: "ruta-product-paso-0", tipo: "guia" },
];

const otorgarSuscripcion = async (db: Db, usuario: string, referencia: string) => {
  for (const r of contenidoDePago()) {
    await db`insert into contenidos (slug, tipo) values (${r.slug}, ${r.tipo}) on conflict (slug) do nothing`;
    await db`
      insert into derechos (usuario_id, contenido_slug, origen, referencia_externa)
      values (${usuario}, ${r.slug}, 'suscripcion', ${referencia})
      on conflict (usuario_id, contenido_slug, origen) do update set hasta = null, referencia_externa = excluded.referencia_externa`;
  }
};

export const aplicarEvento = async (db: Db, proveedor: string, evento: EventoPago, producto: Producto) => {
  const referencia = `${proveedor}:${evento.transaccion}`;
  const suscripcion = producto.incluye === "catalogo";
  if (!suscripcion) await db`insert into contenidos (slug, tipo) values (${producto.slug}, ${producto.tipo}) on conflict (slug) do nothing`;

  if (evento.tipo === "revertida") {
    await db`
      insert into compras (proveedor, transaccion, contenido_slug, email, estado)
      values (${proveedor}, ${evento.transaccion}, ${producto.slug}, ${evento.email}, 'revertida')
      on conflict (proveedor, transaccion, contenido_slug) do update set estado = 'revertida', actualizada_at = now()`;
    await db`update derechos set hasta = now() where origen in ('compra','suscripcion') and referencia_externa = ${referencia}`;
    return "retirado";
  }

  // Un aviso de aprobación que llega tarde no revive una compra devuelta.
  const compra = await db`
    insert into compras (proveedor, transaccion, contenido_slug, email)
    values (${proveedor}, ${evento.transaccion}, ${producto.slug}, ${evento.email})
    on conflict (proveedor, transaccion, contenido_slug) do update set actualizada_at = now()
    returning estado, email`;
  if (compra[0]?.estado === "revertida") return "devuelta-antes";
  // Manda el correo de la primera vez: un aviso repetido con otro correo no abre nada a nadie más.
  const correo = String(compra[0]?.email ?? evento.email).toLowerCase();
  const u = await db`select id from usuarios where lower(email) = ${correo}`;
  for (const f of u) {
    if (suscripcion) await otorgarSuscripcion(db, f.id as string, referencia);
    else await otorgarCamino(db, f.id as string, producto.slug, referencia);
  }
  return u.length ? "desbloqueado" : "pendiente-de-cuenta";
};

/** Al crear la cuenta: da los accesos de las compras hechas con ese correo. */
export const aplicarComprasPendientes = async (db: Db, usuario: string, email: string) => {
  const filas = await db`
    select proveedor, transaccion, contenido_slug from compras where lower(email) = lower(${email}) and estado = 'aprobada'`;
  for (const f of filas) {
    const referencia = `${f.proveedor}:${f.transaccion}`;
    if (f.contenido_slug === SLUG_SUSCRIPCION) await otorgarSuscripcion(db, usuario, referencia);
    else await otorgarCamino(db, usuario, f.contenido_slug as string, referencia);
  }
};
