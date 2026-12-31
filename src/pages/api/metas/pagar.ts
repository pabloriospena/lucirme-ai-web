// Manda a pagar un plan de Metas y propósitos, en pesos con Wompi o en dólares con Polar (?plan=, ?regalo=1,
// ?moneda=usd, ?codigo= y ?acepta=1). No cobra nada aquí.
// Sin haber aceptado que no hay devoluciones no se arma el cobro, y la aceptación queda guardada.
import type { APIRoute } from "astro";
import { registrarAutorizacion } from "../../../lib/autorizaciones.ts";
import { personaDe } from "../../../lib/cuenta-peticion.ts";
import { RUTA_ENTRAR } from "../../../lib/cuenta-v2.ts";
import { hayBaseDeDatos, sql } from "../../../lib/db.ts";
import { DESCUENTO, esCodigoDescuento, esPlan, hayDescuento, hayRegalo, HASTA } from "../../../lib/metas/catalogo.ts";
import { urlCobroMetas, urlCobroPolarMetas } from "../../../lib/metas/cobro.ts";
import { esCodigoCompartido, hayMetas, normalizarCodigo } from "../../../lib/metas/datos.ts";
import { capturar } from "../../../lib/medicion.ts";
import { datosPagoMetas } from "../../../lib/metas/medir.ts";
import { hoyColombia } from "../../../lib/metas/hoy.ts";
import { usuarioId } from "../../../lib/progreso-db.ts";

export const prerender = false;

const APP = "/metas/mi-ano";

export const GET: APIRoute = async ({ locals, url, redirect }) => {
  const plan = url.searchParams.get("plan") ?? "";
  const regalo = url.searchParams.get("regalo") === "1";
  const enDolares = url.searchParams.get("moneda") === "usd";
  if (!esPlan(plan) || hoyColombia() > HASTA) return redirect(`${APP}?v=planes`);
  let volver = `${APP}?v=planes&plan=${plan}${regalo ? "&regalo=1" : ""}`;
  // Quien trae un código no paga otra cosa que el precio con descuento. Si ya no vale, vuelve a ver el precio normal.
  const codigo = url.searchParams.get("codigo");
  // El código de compartir da Pareja y Familia a mitad de precio, en pesos. El Personal con él no se paga, se activa.
  const compartido = codigo !== null && plan !== "personal" ? normalizarCodigo(codigo) : "";
  if (codigo !== null) {
    const vale = plan === "personal" ? esCodigoDescuento(codigo) && hayDescuento() : Boolean(compartido) && hayRegalo();
    if (!vale || regalo || enDolares) return redirect(`${volver}&pago=codigo`);
    if (plan === "personal") volver += `&codigo=${DESCUENTO.codigo}`;
  }
  const persona = await personaDe(locals).catch(() => undefined);
  if (!persona) return redirect(`${RUTA_ENTRAR}?crear=1&redirect_url=${encodeURIComponent(volver)}`);
  // Sin base o sin las tablas no se cobra, porque el pago no abriría nada.
  if (!hayBaseDeDatos() || !(await hayMetas(sql()).catch(() => false))) return redirect(`${volver}&pago=no`);
  if (compartido && !(await esCodigoCompartido(sql(), compartido).catch(() => false))) return redirect(`${volver}&pago=codigo`);
  if (url.searchParams.get("acepta") !== "1") return redirect(volver);
  if (!(await registrarAutorizacion(persona.email, regalo ? "metasRegalo" : "metasPago"))) return redirect(`${volver}&pago=no`);
  const id = await usuarioId(persona);
  const destino = enDolares
    ? urlCobroPolarMetas({ plan, regalo, usuarioId: id, email: persona.email })
    : urlCobroMetas({ plan, regalo, usuarioId: id, email: persona.email, volver: new URL(APP, url.origin).href, codigo: codigo !== null && !compartido, compartido: Boolean(compartido) });
  if (destino) await capturar("metas_checkout_abierto", id, datosPagoMetas(plan, regalo, enDolares ? "polar" : "wompi", false, codigo !== null), persona.email);
  return redirect(destino ?? `${volver}&pago=no`);
};
