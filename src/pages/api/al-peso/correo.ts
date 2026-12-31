// Entrada de los correos reenviados a la dirección propia de cada persona. La llama el servicio que recibe el
// correo, con su secreto. Sin AL_PESO_CORREO_SECRETO la ruta está apagada.
import type { APIRoute } from "astro";
import { timingSafeEqual } from "node:crypto";
import { enVistaPrevia } from "../../../data/en-venta.ts";
import { hayAlPeso, recibirCorreo } from "../../../lib/alpeso/datos.ts";
import { estadoCuenta, hayAutoservicio } from "../../../lib/autoservicio/resultados.ts";
import { tienePlus } from "../../../lib/plus-acceso.ts";
import { json } from "../../../lib/cuenta-peticion.ts";
import { hayBaseDeDatos, sql } from "../../../lib/db.ts";
import { contar } from "../../../lib/limite.ts";

export const prerender = false;

const igual = (a: string, b: string) => {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
};

export const POST: APIRoute = async ({ request }) => {
  const secreto = (process.env.AL_PESO_CORREO_SECRETO || "").trim();
  if (!secreto || !hayBaseDeDatos()) return json({ error: "apagado" }, 503);
  if (!igual(request.headers.get("authorization") ?? "", `Bearer ${secreto}`)) return json({ error: "no-autorizado" }, 401);
  const c = await request.json().catch(() => undefined);
  if (!c?.para || !c?.de) return json({ error: "datos-invalidos" }, 400);
  if ((await contar(`alpeso:correo:${String(c.para).slice(0, 80)}`, 3600)) > 120) return json({ error: "muchos" }, 429);
  const db = sql();
  if (!(await hayAlPeso(db))) return json({ error: "apagado" }, 503);
  const r = await recibirCorreo(db, c, async (id) =>
    enVistaPrevia() || (await tienePlus(db, id)) || Boolean((await hayAutoservicio(db)) && (await estadoCuenta(db, id, "alpeso")).planHasta));
  return json(r);
};
