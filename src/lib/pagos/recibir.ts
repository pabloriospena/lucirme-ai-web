// Punto de entrada común de los avisos de compra. Se usa desde /api/pagos/[proveedor] y /api/hotmart.
import { createHash } from "node:crypto";
import { hayBaseDeDatos, sql } from "../db.ts";
import { aplicarEvento } from "./accesos.ts";
import { hotmart } from "./hotmart.ts";
import { polar } from "./polar.ts";
import { wompi } from "./wompi.ts";
import { PRODUCTOS } from "./productos.ts";
import { compraRegistrada, medirCompra } from "./medir-compra.ts";
import { aplicarPagoComparopoliza, esReferenciaComparopoliza } from "./comparopoliza.ts";
import { aplicarPagoPatrocinio, esReferenciaPatrocinio } from "../patrocinios.ts";
import { aplicarPagoCamino, avisoDePago, esReferenciaCamino } from "../patrocinio-camino.ts";
import { avisarSolicitud } from "../aviso-solicitud.ts";
import { caminoNuevoPorSlug } from "../../data/caminos-nuevos.ts";
import { aplicarPolarTeams, aplicarWompiTeams, esAvisoPolarTeams, esReferenciaTeams, type AlAplicar } from "../pagos-teams.ts";
import { capturar, capturarTeams, type EventoTeams } from "../medicion.ts";
import { aplicarPagoServicio, esReferenciaServicio } from "../autoservicio/cobro.ts";
import { aplicarPagoMetas, aplicarPagoPolarMetas, esReferenciaMetas, planDePolar } from "../metas/cobro.ts";
import { medirPagoMetas, medirPagoRechazado } from "../metas/medir.ts";
import { aplicarPagoTemporada, esReferenciaTemporada } from "../temporada/cobro.ts";
import { medirPagoTemporada } from "../temporada/medir.ts";
import { anotarPolarPremium, aplicarWompiPremium, esAvisoPolarPremium, esReferenciaPremium } from "../premium.ts";
import { aplicarWompiPlus, esReferenciaPlus } from "../premium-plus.ts";

// Eventos de Teams según lo que hizo el aviso. Repetidos o ignorados no se miden.
const EVENTO_TEAMS: Record<string, EventoTeams> = {
  activado: "pago_confirmado", personas: "pago_confirmado", renovado: "renovacion", subio: "plan_cambiado", bajara: "plan_cambiado",
  actualizado: "plan_cambiado", cancelado: "cancelacion",
};
const medirTeams: AlAplicar = (estado, equipoId, datos) =>
  EVENTO_TEAMS[estado] ? capturarTeams(EVENTO_TEAMS[estado], equipoId, { ...datos, resultado: estado }) : undefined;
import type { ProveedorPago } from "./tipos.ts";

const PROVEEDORES: Record<string, ProveedorPago> = { [hotmart.id]: hotmart, [polar.id]: polar, [wompi.id]: wompi };

// Quien patrocina no tiene cuenta: el evento va con un id de la transacción, sin correo.
const medirPatrocinio = (producto: string, tx: any) =>
  capturar("compra_confirmada", `compra_${createHash("sha256").update(`wompi:${String(tx?.id ?? "")}`).digest("hex").slice(0, 24)}`,
    { producto, proveedor: "wompi", moneda: "COP", valor: Number(tx?.amount_in_cents) / 100, sin_cuenta: true }, String(tx?.customer_email ?? ""));

const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export const recibirAviso = async (id: string, request: Request): Promise<Response> => {
  const proveedor = Object.hasOwn(PROVEEDORES, id) ? PROVEEDORES[id] : undefined;
  if (!proveedor) return json({ error: "proveedor-desconocido" }, 404);
  if (!proveedor.configurado()) return json({ error: "sin-clave-configurada" }, 503);
  const texto = await request.text();
  if (!proveedor.autentico(request.headers, texto)) return json({ error: "no-autorizado" }, 401);
  if (!hayBaseDeDatos()) return json({ error: "sin-base" }, 503);

  let cuerpo: unknown = null;
  try { cuerpo = JSON.parse(texto); } catch {}
  // Cobros de Comparopóliza (referencia cp_): se aplican en su propia base. Ver comparopoliza.ts.
  const tx = (cuerpo as any)?.data?.transaction;
  if (proveedor.id === "wompi" && esReferenciaComparopoliza(String(tx?.reference ?? ""))) {
    return json({ ok: true, comparopoliza: await aplicarPagoComparopoliza(tx) });
  }
  // Servicios que funcionan solos (Propuesta Express): referencia sv_. Ver autoservicio/cobro.ts.
  if (proveedor.id === "wompi" && esReferenciaServicio(String(tx?.reference ?? ""))) {
    return json({ ok: true, servicio: (await aplicarPagoServicio(sql(), tx)).estado });
  }
  // Productos de temporada (regalos y tarjetas): referencia tp_. Ver temporada/cobro.ts.
  if (proveedor.id === "wompi" && esReferenciaTemporada(String(tx?.reference ?? ""))) {
    const r = await aplicarPagoTemporada(sql(), tx);
    await medirPagoTemporada(r);
    return json({ ok: true, temporada: r.estado });
  }
  // Planes de Metas y propósitos: referencia mt_. Ver metas/cobro.ts.
  if (proveedor.id === "wompi" && esReferenciaMetas(String(tx?.reference ?? ""))) {
    const r = await aplicarPagoMetas(sql(), tx);
    await medirPagoMetas(r, "wompi", String(tx?.id ?? ""), String(tx?.customer_email ?? ""));
    await medirPagoRechazado(r, String(tx?.status ?? ""), String(tx?.customer_email ?? ""));
    return json({ ok: true, metas: r.estado });
  }
  // Planes de Metas pagados en dólares: se reconocen por el producto de Polar. Ver metas/cobro.ts.
  if (proveedor.id === "polar") {
    const pago = polar.leer(cuerpo);
    if (pago && planDePolar(pago.productoId)) {
      const r = await aplicarPagoPolarMetas(sql(), pago, String((cuerpo as any)?.data?.metadata?.reference_id ?? ""));
      await medirPagoMetas(r, "polar", pago.transaccion, pago.email);
      return json({ ok: true, metas: r.estado });
    }
  }
  // Patrocinio en Descubre: referencia pt_. Abre el proyecto. Ver patrocinios.ts.
  if (proveedor.id === "wompi" && esReferenciaPatrocinio(String(tx?.reference ?? ""))) {
    const patrocinio = await aplicarPagoPatrocinio(sql(), tx);
    if (patrocinio === "pagado" || patrocinio === "pagado-y-abierto") await medirPatrocinio("patrocinio-descubre", tx);
    return json({ ok: true, patrocinio });
  }
  // Patrocinio de un camino: referencia pc_. Aparta la semana y avisa a quien administra. Ver patrocinio-camino.ts.
  if (proveedor.id === "wompi" && esReferenciaCamino(String(tx?.reference ?? ""))) {
    const r = await aplicarPagoCamino(sql(), tx);
    const camino = r.solicitud?.camino ?? "";
    const aviso = avisoDePago(r, caminoNuevoPorSlug(camino)?.titulo ?? camino, String(tx?.id ?? ""));
    if (aviso) await avisarSolicitud(aviso);
    if (r.estado === "pagado") await medirPatrocinio("patrocinio-camino", tx);
    return json({ ok: true, patrocinioCamino: r.estado });
  }
  // Planes de LuciRMe Teams para empresas: referencia lt_ en Wompi, productos de POLAR_TEAMS en Polar. Ver pagos-teams.ts.
  if (proveedor.id === "wompi" && esReferenciaTeams(String(tx?.reference ?? ""))) {
    return json({ ok: true, teams: await aplicarWompiTeams(sql(), tx, medirTeams) });
  }
  if (proveedor.id === "polar" && esAvisoPolarTeams(cuerpo)) {
    return json({ ok: true, teams: await aplicarPolarTeams(sql(), cuerpo, medirTeams) });
  }
  // Premium Plus en pesos: referencia lpp_. Ver premium-plus.ts.
  if (proveedor.id === "wompi" && esReferenciaPlus(String(tx?.reference ?? ""))) {
    const r = await aplicarWompiPlus(sql(), tx);
    if (r.usuarioId && (r.estado === "activado" || r.estado === "renovado")) {
      await capturar("suscripcion_confirmada", r.usuarioId, { producto: "personas", plan: "plus", proveedor: "wompi", meses: r.meses, resultado: r.estado });
    }
    return json({ ok: true, premiumPlus: r.estado });
  }
  // Premium de personas en pesos: referencia lp_. Ver premium.ts.
  if (proveedor.id === "wompi" && esReferenciaPremium(String(tx?.reference ?? ""))) {
    const r = await aplicarWompiPremium(sql(), tx);
    if (r.usuarioId && (r.estado === "activado" || r.estado === "renovado")) {
      await capturar("suscripcion_confirmada", r.usuarioId, { producto: "personas", proveedor: "wompi", meses: r.meses, resultado: r.estado });
    }
    return json({ ok: true, premium: r.estado });
  }
  // Premium en dólares: se anota el estado para Mi suscripción y el acceso sigue por aplicarEvento, como desde el 9 dic.
  let premium: string | undefined;
  if (proveedor.id === "polar" && esAvisoPolarPremium(cuerpo)) {
    try { premium = await anotarPolarPremium(sql(), cuerpo); } catch (e) { console.warn("[premium] No se anotó el aviso de Polar", e); }
  }
  const evento = proveedor.leer(cuerpo);
  if (!evento) return json({ ok: true, ignorado: "evento-sin-accion", premium });
  const lista = PRODUCTOS[proveedor.id] ?? {};
  const producto = Object.hasOwn(lista, evento.productoId) ? lista[evento.productoId] : undefined;
  if (!producto) return json({ ok: true, ignorado: "producto-sin-contenido" });
  const yaEstaba = await compraRegistrada(sql(), proveedor.id, evento, producto.slug);
  const estado = await aplicarEvento(sql(), proveedor.id, evento, producto);
  await medirCompra(sql(), { proveedor: proveedor.id, evento, slug: producto.slug, cuerpo, estado, yaEstaba, premium });
  return json({ ok: true, estado, premium });
};
