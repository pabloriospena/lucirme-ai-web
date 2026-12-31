// Al Peso con cuenta: leer lo guardado (GET) y hacer un cambio (POST). Solo con sesión.
import type { APIRoute } from "astro";
import { enVistaPrevia } from "../../../data/en-venta.ts";
import { leerAlertas } from "../../../lib/alpeso/alertas.ts";
import { columnasValidas, leerTabla, movimientosDeTabla, obligacionesDeTabla } from "../../../lib/alpeso/tabla.ts";
import { borrarTodo, codigoDe, guardarAccion, hayAlPeso, leerEstado } from "../../../lib/alpeso/datos.ts";
import { hoyColombia, validar, type Accion, type DatosObligacion } from "../../../lib/alpeso/movimientos.ts";
import { registrarAutorizacion } from "../../../lib/autorizaciones.ts";
import { estadoCuenta, hayAutoservicio } from "../../../lib/autoservicio/resultados.ts";
import { tienePlus } from "../../../lib/plus-acceso.ts";
import { json, personaDe } from "../../../lib/cuenta-peticion.ts";
import { hayBaseDeDatos, sql } from "../../../lib/db.ts";
import { contar } from "../../../lib/limite.ts";
import { capturar } from "../../../lib/medicion.ts";
import { usuarioId } from "../../../lib/progreso-db.ts";

export const prerender = false;

const abrir = async (locals: unknown) => {
  if (!hayBaseDeDatos()) return undefined;
  const p = await personaDe(locals).catch(() => undefined);
  if (!p) return undefined;
  const db = sql();
  if (!(await hayAlPeso(db).catch(() => false))) return undefined;
  return { db, p, id: await usuarioId(p) };
};

/** Traer del banco es lo que se paga. En vista previa está abierto para probarlo. */
const planDe = async (db: ReturnType<typeof sql>, id: string) =>
  enVistaPrevia() || (await tienePlus(db, id)) || Boolean((await hayAutoservicio(db)) && (await estadoCuenta(db, id, "alpeso")).planHasta);

const dominio = () => (process.env.AL_PESO_CORREO || "").trim();

const obligacion = (o: any): DatosObligacion => ({
  nombre: String(o?.nombre ?? ""), monto: Number(o?.monto), dia: Number(o?.dia), categoria: String(o?.categoria),
  cada: o?.cada === undefined ? undefined : Number(o.cada),
  cambia: o?.cambia === undefined ? undefined : o.cambia === true,
  cuotas: o?.cuotas === undefined ? undefined : Number(o.cuotas),
  toca: o?.toca ? String(o.toca) : undefined,
});

export const GET: APIRoute = async ({ locals }) => {
  const s = await abrir(locals);
  if (!s) return json({ error: "sin-cuenta" }, 401);
  const { estado, confirmacion } = await leerEstado(s.db, s.id);
  const plan = await planDe(s.db, s.id);
  const correo = plan && dominio() ? `${await codigoDe(s.db, s.id)}@${dominio()}` : null;
  return json({ estado, plan, correo, confirmacion });
};

export const POST: APIRoute = async ({ locals, request }) => {
  const s = await abrir(locals);
  if (!s) return json({ error: "Vuelve a entrar para guardar." }, 401);
  // Solo JSON: un formulario de otra web no puede mandarlo.
  if (!request.headers.get("content-type")?.includes("application/json")) return json({ error: "datos-invalidos" }, 400);
  if ((await contar(`alpeso:m:${s.id}`, 60)) > 90) return json({ error: "Muchos cambios seguidos. Espera un momento." }, 429);
  const texto = await request.text();
  if (texto.length > 250_000) return json({ error: "Es demasiado texto de una vez." }, 413);
  let c: any;
  try { c = JSON.parse(texto); } catch { return json({ error: "datos-invalidos" }, 400); }

  let accion: Accion;
  let noLeidos = 0;
  if (c.accion === "alertas") {
    if (!(await planDe(s.db, s.id))) return json({ error: "Traer las alertas del banco es parte del mes de pago." }, 402);
    const leido = leerAlertas(String(c.texto ?? ""));
    noLeidos = leido.noLeidos;
    accion = { accion: "agregar", nuevos: leido.movimientos };
  } else if (c.accion === "tabla") {
    const hoy = hoyColombia();
    const leida = leerTabla(String(c.texto ?? ""), hoy);
    if (!leida) return json({ error: "No encontré una tabla." }, 400);
    const tabla = { ...leida, columnas: columnasValidas(leida, c.columnas) };
    if (c.como === "obligaciones") {
      const l = obligacionesDeTabla(tabla, hoy);
      noLeidos = l.omitidas;
      accion = { accion: "obligaciones", filas: l.obligaciones, mes: String(c.mes) };
    } else {
      // Traer movimientos en bloque es parte del mes de pago. La primera tabla es gratis.
      const gratis = !(await planDe(s.db, s.id));
      if (gratis && (await leerEstado(s.db, s.id)).estado.tablaUsada) return json({ error: "Tu primera tabla ya la guardaste. Las siguientes son parte del mes de pago." }, 402);
      const l = movimientosDeTabla(tabla, hoy);
      noLeidos = l.omitidas;
      accion = { accion: "agregar", nuevos: l.movimientos, gratis };
    }
  } else if (c.accion === "anotar") {
    const nuevo = validar({ ...c.mov, origen: "mano" });
    if (!nuevo) return json({ error: "Revisa el valor y la fecha." }, 400);
    accion = { accion: "agregar", nuevos: [nuevo] };
  } else if (c.accion === "editar") accion = { accion: "editar", id: String(c.id), monto: Number(c.monto), fecha: String(c.fecha), detalle: String(c.detalle ?? "") };
  else if (c.accion === "restaurar") accion = { accion: "restaurar", mov: c.mov ?? {}, ligas: Array.isArray(c.ligas) ? c.ligas.slice(0, 24) : [] };
  else if (c.accion === "importar") accion = { accion: "importar", estado: c.estado };
  else if (c.accion === "categoria") accion = { accion: "categoria", id: String(c.id), categoria: String(c.categoria) };
  else if (c.accion === "borrar") accion = { accion: "borrar", id: String(c.id) };
  else if (c.accion === "tope") accion = { accion: "tope", categoria: String(c.categoria), monto: Number(c.monto) };
  else if (c.accion === "obligacion") accion = { accion: "obligacion", id: c.id ? String(c.id) : undefined, mes: String(c.mes), ...obligacion(c) };
  else if (c.accion === "obligaciones") accion = { accion: "obligaciones", filas: (Array.isArray(c.filas) ? c.filas.slice(0, 30) : []).map(obligacion), mes: String(c.mes) };
  else if (c.accion === "gastos") accion = { accion: "gastos", items: (Array.isArray(c.items) ? c.items : []).map((g: any) => ({
    detalle: String(g?.detalle ?? ""), monto: Number(g?.monto), fecha: String(g?.fecha), sentido: g?.sentido === "entra" ? "entra" as const : "sale" as const,
    categoria: g?.categoria ? String(g.categoria) : undefined, obligacion: g?.obligacion ? String(g.obligacion) : undefined,
  })) };
  else if (c.accion === "valor") accion = { accion: "valor", id: String(c.id), mes: String(c.mes), monto: Number(c.monto) };
  else if (c.accion === "ingreso") accion = { accion: "ingreso", monto: Number(c.monto) };
  else if (c.accion === "quitarObligacion") accion = { accion: "quitarObligacion", id: String(c.id) };
  else if (c.accion === "pagada") accion = { accion: "pagada", id: String(c.id), mes: String(c.mes), mov: c.mov ? String(c.mov) : undefined };
  else if (c.accion === "noPagada") accion = { accion: "noPagada", id: String(c.id), mes: String(c.mes) };
  else if (c.accion === "borrarTodo") {
    await borrarTodo(s.db, s.id);
    return json({ estado: (await leerEstado(s.db, s.id)).estado, agregados: 0, repetidos: 0, noLeidos: 0 });
  } else return json({ error: "datos-invalidos" }, 400);

  const antes = ["agregar", "gastos", "obligacion", "obligaciones", "importar", "ingreso"].includes(accion.accion) ? (await leerEstado(s.db, s.id)).estado : undefined;
  const primera = Boolean(antes) && !antes!.movimientos.length && !antes!.obligaciones.length && !antes!.ingreso;
  const hecho = await guardarAccion(s.db, s.id, accion);
  if (primera && (hecho.estado.movimientos.length || hecho.estado.obligaciones.length || hecho.estado.ingreso)) {
    await registrarAutorizacion(s.p.email, "alpeso");
    await capturar("alpeso_primer_movimiento", s.id, { desde: c.accion }, s.p.email);
  }
  return json({ ...hecho, noLeidos });
};
