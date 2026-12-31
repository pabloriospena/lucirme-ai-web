// El código del plan Personal gratis para quien comparte su tarjeta. No pide cuenta: GET dice si quedan cupos y POST
// entrega un código, que se activa con la cuenta. La web no puede comprobar la historia ni la etiqueta.
import type { APIRoute } from "astro";
import { json } from "../../../lib/cuenta-peticion.ts";
import { hayBaseDeDatos, sql } from "../../../lib/db.ts";
import { contar } from "../../../lib/limite.ts";
import { REGALO, hayRegalo } from "../../../lib/metas/catalogo.ts";
import { codigoDeIntento, nuevoCodigo } from "../../../lib/metas/cobro.ts";
import { entregarRegalo, esCodigoCompartido, hayMetas, quedanRegalos } from "../../../lib/metas/datos.ts";

export const prerender = false;

/** Por red y por día. Varios celulares pueden salir por la misma red, así que no es uno solo. */
const POR_DIA = 5;
const NO_SALIO = "No pudimos darte el código. Intenta de nuevo.";

const base = async () => {
  if (!hayBaseDeDatos()) return undefined;
  const db = sql();
  return (await hayMetas(db).catch(() => false)) ? db : undefined;
};

export const GET: APIRoute = async () => {
  if (!hayRegalo()) return json({ abierto: false });
  const db = await base();
  if (!db) return json({ abierto: false });
  try { return json({ abierto: (await quedanRegalos(db, REGALO.cupos)) > 0 }); }
  catch { return json({ abierto: false }); }
};

export const POST: APIRoute = async ({ request, clientAddress }) => {
  // Solo JSON: un formulario de otra web no puede pedirlo.
  if (!request.headers.get("content-type")?.startsWith("application/json")) return json({ error: NO_SALIO }, 400);
  if (!hayRegalo()) return json({ cerrado: "fecha" });
  const cuerpo = await request.json().catch(() => null);
  const intento = typeof cuerpo?.intento === "string" && /^[a-z0-9]{16,64}$/.test(cuerpo.intento) ? cuerpo.intento : "";
  const propio = intento ? codigoDeIntento(intento) : "";
  const db = await base();
  if (!db) return json({ error: NO_SALIO }, 503);
  try {
    // Un pedido repetido recibe su mismo código y no cuenta para el límite.
    if (propio && (await esCodigoCompartido(db, propio))) return json({ codigo: propio });
    let ip = "";
    try { ip = clientAddress; } catch {}
    if ((await contar(`metas:regalo:${ip || "anon"}`, 86400)) > POR_DIA) return json({ error: "Ya salieron varios códigos desde tu red. Prueba mañana." }, 429);
    const codigo = await entregarRegalo(db, REGALO.cupos, propio ? () => propio : nuevoCodigo);
    return json(codigo ? { codigo } : { cerrado: "cupos" });
  } catch (e) {
    console.warn("[metas] No se pudo entregar el código", e);
    return json({ error: NO_SALIO }, 503);
  }
};
