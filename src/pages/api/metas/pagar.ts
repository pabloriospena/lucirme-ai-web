// Manda a pagar un plan de Metas y propósitos, en pesos con Wompi o en dólares con Polar (?plan=, ?regalo=1,
// ?moneda=usd y ?acepta=1). No cobra nada aquí. Los regalos solo van en pesos.
// Sin haber aceptado que no hay devoluciones no se arma el cobro, y la aceptación queda guardada.
import type { APIRoute } from "astro";
import { registrarAutorizacion } from "../../../lib/autorizaciones.ts";
import { personaDe } from "../../../lib/cuenta-peticion.ts";
import { RUTA_ENTRAR } from "../../../lib/cuenta-v2.ts";
import { hayBaseDeDatos, sql } from "../../../lib/db.ts";
import { esPlan, HASTA } from "../../../lib/metas/catalogo.ts";
import { urlCobroMetas, urlCobroPolarMetas } from "../../../lib/metas/cobro.ts";
import { hayMetas } from "../../../lib/metas/datos.ts";
import { hoyColombia } from "../../../lib/metas/hoy.ts";
import { usuarioId } from "../../../lib/progreso-db.ts";

export const prerender = false;

const APP = "/metas/mi-ano";

export const GET: APIRoute = async ({ locals, url, redirect }) => {
  const plan = url.searchParams.get("plan") ?? "";
  const regalo = url.searchParams.get("regalo") === "1";
  const enDolares = url.searchParams.get("moneda") === "usd" && !regalo;
  if (!esPlan(plan) || hoyColombia() > HASTA) return redirect(`${APP}?v=planes`);
  const volver = `${APP}?v=planes&plan=${plan}${regalo ? "&regalo=1" : ""}`;
  const persona = await personaDe(locals).catch(() => undefined);
  if (!persona) return redirect(`${RUTA_ENTRAR}?crear=1&redirect_url=${encodeURIComponent(volver)}`);
  // Sin base o sin las tablas no se cobra, porque el pago no abriría nada.
  if (!hayBaseDeDatos() || !(await hayMetas(sql()).catch(() => false))) return redirect(`${volver}&pago=no`);
  if (url.searchParams.get("acepta") !== "1") return redirect(volver);
  if (!(await registrarAutorizacion(persona.email, regalo ? "metasRegalo" : "metasPago"))) return redirect(`${volver}&pago=no`);
  const id = await usuarioId(persona);
  const destino = enDolares
    ? urlCobroPolarMetas({ plan, usuarioId: id, email: persona.email })
    : urlCobroMetas({ plan, regalo, usuarioId: id, email: persona.email, volver: new URL(APP, url.origin).href });
  return redirect(destino ?? `${volver}&pago=no`);
};
