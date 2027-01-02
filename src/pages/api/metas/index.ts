// Metas y propósitos con cuenta: leer lo guardado (GET) y hacer un cambio (POST). Solo con sesión.
import type { APIRoute } from "astro";
import { registrarAutorizacion } from "../../../lib/autorizaciones.ts";
import { json, personaDe } from "../../../lib/cuenta-peticion.ts";
import { hayBaseDeDatos, sql } from "../../../lib/db.ts";
import { contar } from "../../../lib/limite.ts";
import { capturar } from "../../../lib/medicion.ts";
import { codigoDe } from "../../../lib/invitaciones.ts";
import { HASTA, tipoDe } from "../../../lib/metas/catalogo.ts";
import { nuevoSello, urlCobroMetas } from "../../../lib/metas/cobro.ts";
import { apartarMitad, canjearPersonal, leerPuntosMetas } from "../../../lib/metas/puntos.ts";
import {
  activarBorradores, anotarAvance, borrarItem, cambiarNombres, canjear, compartirItem, crearItem, desmarcar, editarItem, esPaseCompartido, guardarIdeas,
  guardarBorradores, guardarNombre, hayMetas, importar, itemPropio, leerEstado, paseDe, quitarAvance, reclamar, type Fallo, type Hecho,
} from "../../../lib/metas/datos.ts";
import { pedirIdeas } from "../../../lib/metas/ideas.ts";
import { datosPagoMetas } from "../../../lib/metas/medir.ts";
import { usuarioId } from "../../../lib/progreso-db.ts";
import { hoyColombia } from "../../../lib/metas/hoy.ts";

export const prerender = false;

const abrir = async (locals: unknown) => {
  if (!hayBaseDeDatos()) return undefined;
  const p = await personaDe(locals).catch(() => undefined);
  if (!p) return undefined;
  const db = sql();
  if (!(await hayMetas(db).catch(() => false))) return undefined;
  return { db, p, id: await usuarioId(p) };
};
type Sesion = NonNullable<Awaited<ReturnType<typeof abrir>>>;

const autorizado = async (s: Sesion) =>
  (await s.db`select 1 from autorizaciones where lower(email) = ${s.p.email.toLowerCase()} and formulario = 'metas' limit 1`).length > 0;

/** Los puntos de la persona y su enlace para invitar. Si algo falla, la app sigue sin ellos. */
const puntosDe = async (s: Sesion, origen: string) => {
  try {
    const p = await leerPuntosMetas(s.db, { id: s.id, clerkUserId: s.p.clerkUserId });
    return p ? { ...p, enlace: `${origen}/metas?ref=${await codigoDe(s.p)}` } : null;
  } catch (e) {
    console.warn("[metas] No se pudieron leer las Luquitas", e);
    return null;
  }
};

const responder = async (s: Sesion, extra: Record<string, unknown> = {}) => {
  // Si ya pagó, usó puntos o activó un código, lo que dejó armado queda guardado aquí mismo.
  const activados = await activarBorradores(s.db, s.id, hoyColombia());
  if (activados.length) {
    await ponerNombre(s);
    for (const [n, a] of activados.entries()) {
      await capturar("metas_creada", s.id, { clase: tipoDe(a.datos.tipo).clase, tipo: a.datos.tipo, primera: n === 0 }, s.p.email);
    }
  }
  const estado = await leerEstado(s.db, s.id, hoyColombia());
  // La primera vez se propone el nombre de la cuenta.
  if (!estado.nombre) estado.nombre = s.p.nombre.split(" ")[0]?.slice(0, 30) ?? "";
  return json({ estado, autorizado: await autorizado(s), ...(activados.length && { activados: activados.map((a) => a.id) }), ...extra });
};

/** El primer nombre de la cuenta, solo si todavía no eligió otro. */
const ponerNombre = async (s: Sesion) => {
  if (!s.p.nombre) return;
  const [f] = await s.db`select 1 from metas_perfil where usuario_id = ${s.id}`;
  if (!f) await guardarNombre(s.db, s.id, s.p.nombre.split(" ")[0] ?? "");
};

const MENSAJES: Record<Fallo, string> = {
  "datos-invalidos": "Revisa los datos.",
  tope: "Llegaste al máximo de avances.",
  "no-existe": "No lo encontramos. Recarga la página.",
  "sin-plan": "Esto es parte de un plan.",
  "sin-cupo": "Ese plan ya no tiene cupos.",
  codigo: "No encontramos ese código. Revisa que esté completo.",
  "ya-tienes": "Ya tienes un plan activo con los mismos cupos o más.",
};

export const GET: APIRoute = async ({ locals, request }) => {
  const s = await abrir(locals);
  if (!s) return json({ error: "sin-cuenta" }, 401);
  await reclamar(s.db, s.id, s.p.verificados, hoyColombia()).catch((e) => console.warn("[metas] No se pudo reclamar", e));
  // Quien está en un plan queda con su nombre, para que los demás lo reconozcan.
  if (await paseDe(s.db, s.id, hoyColombia())) await ponerNombre(s);
  return responder(s, { puntos: await puntosDe(s, new URL(request.url).origin) });
};

export const POST: APIRoute = async ({ locals, request }) => {
  const s = await abrir(locals);
  if (!s) return json({ error: "Vuelve a entrar para guardar." }, 401);
  // Solo JSON: un formulario de otra web no puede mandarlo.
  if (!request.headers.get("content-type")?.includes("application/json")) return json({ error: "Revisa los datos." }, 400);
  if ((await contar(`metas:m:${s.id}`, 60)) > 90) return json({ error: "Muchos cambios seguidos. Espera un momento." }, 429);
  const texto = await request.text();
  if (texto.length > 200_000) return json({ error: "Es demasiado de una vez." }, 413);
  let c: any;
  try { c = JSON.parse(texto); } catch { return json({ error: "Revisa los datos." }, 400); }

  const hoy = hoyColombia();
  const accion = String(c?.accion ?? "");

  // Guardar en la cuenta pide la autorización de datos la primera vez.
  if (accion === "crear" || accion === "importar" || accion === "canjear" || (accion === "borrador" && c.items?.length)) {
    if (!(await autorizado(s))) {
      if (c.autorizo !== true) return json({ error: "Actualiza la página y vuelve a tocar Guardar." }, 400);
      if (!(await registrarAutorizacion(s.p.email, "metas"))) return json({ error: "No pudimos guardar. Intenta de nuevo." }, 500);
    }
  }
  if (accion === "canjear" && (await contar(`metas:codigo:${s.id}`, 3600)) > 10) return json({ error: "Muchos intentos. Prueba en un rato." }, 429);

  if (accion === "ideas") {
    const f = await itemPropio(s.db, s.id, c.id);
    if (f && !f.datos.ideas?.length && (await contar(`metas:ia:${s.id}`, 86400)) <= 15) {
      const ideas = await pedirIdeas(f.datos).catch(() => []);
      if (ideas.length) await guardarIdeas(s.db, s.id, f.id, ideas);
    }
    return responder(s);
  }

  // Pagar con puntos. Va por aquí y no por un enlace para que otra web no pueda gastarlos.
  if (accion === "puntos") {
    if (c.modo !== "mitad" && c.modo !== "completo") return json({ error: "Revisa los datos." }, 400);
    if (c.acepta !== true) return json({ error: "Marca la casilla para pagar." }, 400);
    if (hoy > HASTA) return json({ error: "Los planes del año ya cerraron." }, 400);
    const origen = new URL(request.url).origin;
    const quien = { id: s.id, clerkUserId: s.p.clerkUserId };
    if (!(await registrarAutorizacion(s.p.email, "metasPago"))) return json({ error: "No pudimos guardar. Intenta de nuevo." }, 500);
    const sello = nuevoSello();
    let destino: string | null = null;
    if (c.modo === "mitad") {
      destino = urlCobroMetas({ plan: "personal", regalo: false, usuarioId: s.id, email: s.p.email, volver: new URL("/metas/mi-ano", origen).href, mitad: sello });
      if (!destino) return json({ error: "El pago no está disponible en este momento. Intenta más tarde." }, 503);
    }
    const r = c.modo === "mitad" ? await apartarMitad(s.db, quien, sello, hoy) : await canjearPersonal(s.db, quien, hoy);
    if (r === "apartados") return json({ error: "Tienes un pago a medias sin terminar. Sus Luquitas vuelven en un par de horas." }, 400);
    if (r === "puntos-insuficientes") return json({ error: "Todavía no te alcanzan las Luquitas." }, 400);
    if (r === "ya-tienes") return json({ error: MENSAJES["ya-tienes"] }, 400);
    if (r !== "listo") return json({ error: "No pudimos usar tus Luquitas. Intenta de nuevo." }, 503);
    if (!destino) await capturar("metas_canje_puntos", s.id, { plan: "personal" }, s.p.email);
    else await capturar("metas_checkout_abierto", s.id, datosPagoMetas("personal", false, "wompi", true), s.p.email);
    return responder(s, { ...(destino && { destino }), puntos: await puntosDe(s, origen) });
  }

  // Guardar algo nuevo es de pago. Lo que se guardó gratis antes sigue igual.
  if (accion === "crear" && !(await paseDe(s.db, s.id, hoy))) return json({ error: "Para guardar elige un plan." }, 402);

  let h: Hecho;
  if (accion === "crear") h = await crearItem(s.db, s.id, c.item, hoy);
  else if (accion === "borrador") h = await guardarBorradores(s.db, s.id, c.items);
  else if (accion === "editar") h = await editarItem(s.db, s.id, c);
  else if (accion === "borrar") h = await borrarItem(s.db, s.id, c.id);
  else if (accion === "compartir") h = await compartirItem(s.db, s.id, c.id, c.compartida === true, hoy);
  else if (accion === "avance") h = await anotarAvance(s.db, s.id, c, hoy);
  else if (accion === "desmarcar") h = await desmarcar(s.db, s.id, c, hoy);
  else if (accion === "quitar") h = await quitarAvance(s.db, s.id, c, hoy);
  else if (accion === "nombre") { await guardarNombre(s.db, s.id, c.nombre); h = { ok: true }; }
  else if (accion === "nombres") h = await cambiarNombres(s.db, s.id, c, hoy);
  else if (accion === "importar") h = await importar(s.db, s.id, c, hoy);
  else if (accion === "canjear") {
    const antes = (await paseDe(s.db, s.id, hoy))?.id;
    h = await canjear(s.db, s.id, c.codigo, hoy);
    const pase = h.ok ? await paseDe(s.db, s.id, hoy) : undefined;
    if (pase && pase.id !== antes) {
      const porCompartir = await esPaseCompartido(s.db, pase.id).catch(() => false);
      await capturar("metas_codigo_activado", s.id, { plan: pase.plan, ...(porCompartir && { por_compartir: true }) }, s.p.email);
    }
  } else return json({ error: "Revisa los datos." }, 400);

  if (!h.ok) return json({ error: MENSAJES[h.error] }, h.error === "no-existe" ? 404 : h.error === "sin-plan" ? 402 : 400);

  if (accion === "crear" || accion === "canjear") await ponerNombre(s);
  if (accion === "crear" && h.id) {
    const t = tipoDe(c.item.tipo);
    await capturar("metas_creada", s.id, { clase: t.clase, tipo: c.item.tipo, primera: Boolean(h.primero) }, s.p.email);
  }
  if (accion === "avance" && h.primero) await capturar("metas_primer_avance", s.id, {}, s.p.email);
  return responder(s, h.id ? { id: h.id } : {});
};
