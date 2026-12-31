// Lo que hacen las rutas del diagnóstico. Devuelve estado y cuerpo, sin depender de Astro, para poder probarlo.
import type { Db } from "../cuenta-datos.ts";
import { armarInforme, MINIMO_AREA, rubrica, temaDe, TOPE, type Respuesta } from "./calculo.ts";
import * as datos from "./datos.ts";
import { responderPregunta, revisarPedido } from "./ia.ts";
import { AREA_IDS, TXT } from "./textos.ts";
import { resultadoDe, type Accion, type Estado, type Idioma } from "./vistas.ts";

export interface Contexto {
  /** Cuenta las veces que se repite una clave en una ventana de segundos. */
  contar: (clave: string, segundos: number) => Promise<number>;
  quien: string;
  /** Sin cobro: el informe completo se abre solo fuera de producción. */
  cobroAbierto: boolean;
  /** La cuenta de quien pide. Solo se consulta para crear y manejar un diagnóstico, nunca al responder. */
  cuenta?: datos.Cuenta;
  pedir?: typeof fetch;
}
export interface Salida { status: number; cuerpo: Record<string, unknown>; llaves?: string }

const ok = (cuerpo: Record<string, unknown>, llaves?: string): Salida => ({ status: 200, cuerpo, llaves });
const no = (status: number, error: string, mas: Record<string, unknown> = {}): Salida => ({ status, cuerpo: { error, ...mas } });
const limpio = (s: unknown, tope: number) => String(s ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, tope);
const entero = (v: unknown, min: number, max: number) => (Number.isInteger(v) && (v as number) >= min && (v as number) <= max ? (v as number) : undefined);
const idiomaDe = (v: unknown): Idioma => (v === "en" ? "en" : "es");
const M = {
  es: { datos: "Revisa los datos e intenta de nuevo.", muchos: "Hiciste muchos intentos. Prueba en un rato.", nombre: TXT.es.create.needName, area: TXT.es.create.needArea, abierto: "Ya tienes un diagnóstico abierto. Ciérralo desde su informe para crear otro.", cerrado: "Este diagnóstico ya no recibe respuestas.", permiso: "Entra con tu cuenta o abre tu enlace privado para hacer cambios.", cuenta: "Entra con tu cuenta para crear el diagnóstico." },
  en: { datos: "Check the details and try again.", muchos: "Too many attempts. Try again in a while.", nombre: TXT.en.create.needName, area: TXT.en.create.needArea, abierto: "You already have an open assessment. Close it from its report to create another one.", cerrado: "This assessment is no longer taking answers.", permiso: "Sign in or open your private link to make changes.", cuenta: "Sign in to create the assessment." },
};

/** A dónde va quien quiere crear sin sesión. Vuelve a crear al entrar. */
export const URL_CUENTA = `/v2/entrar?crear=1&redirect_url=${encodeURIComponent("/diagnostico-ia/crear")}`;

export async function crear(db: Db, body: any, cookie: string | undefined, ctx: Contexto): Promise<Salida> {
  const L = M[idiomaDe(body?.lang)];
  const cuenta = await ctx.cuenta?.();
  if (!cuenta) return no(401, L.cuenta, { ir: URL_CUENTA });
  const nombre = limpio(body?.nombre, 40);
  if (!nombre) return no(400, L.nombre);
  const areas = AREA_IDS.slice(0, 6).filter((a) => Array.isArray(body?.areas) && body.areas.includes(a));
  if (!areas.length) return no(400, L.area);
  const nuevo = {
    nombre, areas,
    invitados: entero(body?.invitados, 1, 2000) ?? 0,
    idioma: entero(body?.idioma, 0, 2) ?? 2,
    practica: body?.practica !== false,
    pregunta: limpio(body?.pregunta, 90),
  };
  const ya = await datos.abiertoDeLaCuenta(db, cuenta);
  if (ya) return no(409, L.abierto, { ir: `/diagnostico-ia/informe?d=${ya.slug}` });
  if ((await ctx.contar(`diag:crear:${ctx.quien}`, 3600)) > 10) return no(429, L.muchos);
  const { slug, llave } = await datos.crearEquipo(db, nuevo, cuenta);
  return ok({ slug, ir: `/diagnostico-ia/compartir?d=${slug}` }, datos.sumarLlave(cookie, slug, llave));
}

export async function responder(db: Db, body: any, ctx: Contexto): Promise<Salida> {
  const lang = idiomaDe(body?.lang);
  const L = M[lang];
  const e = await datos.porSlug(db, String(body?.slug ?? ""));
  if (!e || !e.abierto) return no(409, L.cerrado);
  const a = body?.a ?? {};
  const escala = Object.fromEntries((["freq", "use", "ctx", "check", "data", "task", "hours", "block"] as const).map((k) => [k, entero(a[k], 0, 3)]));
  if (![...e.areas, "otr"].includes(a.area) || Object.values(escala).some((v) => v === undefined)) return no(400, L.datos);
  if ((await ctx.contar(`diag:responder:${e.slug}:${ctx.quien}`, 3600)) > 80) return no(429, L.muchos);
  if ((await datos.contarRespuestas(db, e)) >= TOPE[e.plan]) return no(409, L.cerrado);

  // El texto del pedido se puntúa y se olvida. No se guarda.
  const texto = e.practica ? String(body?.texto ?? "").trim().slice(0, 600) : "";
  const hizo = texto.split(/\s+/).filter(Boolean).length >= 4;
  let crit = [false, false, false, false, false];
  let mejor = "";
  if (hizo) {
    const puedeIA = (await ctx.contar(`diag:ia:${ctx.quien}`, 60)) <= 20;
    const revision = puedeIA ? await revisarPedido(texto, (TXT[lang].scenario as Record<string, string>)[a.area], lang, ctx.pedir) : null;
    crit = revision?.crit ?? rubrica(texto);
    mejor = revision?.mejor ?? "";
  }
  const r: Respuesta = {
    area: a.area, ...(escala as any), crit, practiced: hizo,
    theme: e.pregunta ? temaDe(String(body?.propia ?? "").slice(0, 300)) : 4,
  };
  if (!(await datos.guardarRespuesta(db, e, r))) return no(409, L.cerrado);
  return ok({ resultado: resultadoDe(r, mejor) });
}

/** Lo que ve quien creó el diagnóstico: el informe armado, sin respuestas sueltas. */
export async function estadoInforme(db: Db, e: datos.Equipo, ola: number, ctx: Pick<Contexto, "cobroAbierto">): Promise<Partial<Estado>> {
  const vista = (ola === 1 || e.ola === 1 ? 1 : 2) as 1 | 2;
  const actual = await datos.respuestasDe(db, e, vista);
  const anterior = vista === 2 ? await datos.respuestasDe(db, e, 1) : [];
  return {
    slug: e.slug, nombre: e.nombre, pregunta: e.pregunta, plan: e.plan, abierto: e.abierto, invitados: e.invitados,
    ola: vista, olas: e.ola, acciones: e.acciones as Record<string, Accion>, creado: new Date(e.creado_at).toISOString(),
    cobroAbierto: ctx.cobroAbierto,
    informe: armarInforme(actual, { invitados: e.invitados, plan: e.plan, anterior }),
  };
}

export async function gestionar(db: Db, body: any, cookie: string | undefined, ctx: Contexto): Promise<Salida> {
  const L = M[idiomaDe(body?.lang)];
  const d = await datos.conAcceso(db, String(body?.slug ?? ""), cookie, ctx.cuenta);
  if (!d) return no(403, L.permiso);
  const e = d.equipo;
  const ola = body?.ola === 1 ? 1 : 2;
  switch (body?.accion) {
    case "abierto":
      await datos.cambiarAbierto(db, e, body?.valor === true);
      break;
    case "completo":
      if (!ctx.cobroAbierto) return no(403, L.datos);
      await datos.abrirCompleto(db, e);
      break;
    case "segunda":
      if (e.plan !== "completo") return no(403, L.datos);
      await datos.segundaOla(db, e);
      break;
    case "borrar":
      await datos.borrarEquipo(db, e);
      return ok({ borrado: true });
    case "plan30": {
      const id = body?.id;
      const a = body?.valor ?? {};
      if (!["data", "task", "ctx"].includes(id)) return no(400, L.datos);
      const due = /^\d{4}-\d{2}-\d{2}$/.test(a.due) ? a.due : "";
      await datos.guardarAccion(db, e, id, { owner: limpio(a.owner, 30), due, status: entero(a.status, 0, 2) ?? 0 });
      break;
    }
    case "ver":
      break;
    default:
      return no(400, L.datos);
  }
  const nuevo = (await datos.porSlug(db, e.slug))!;
  return ok({ estado: await estadoInforme(db, nuevo, body?.accion === "segunda" ? 2 : ola, ctx) });
}

export async function preguntar(db: Db, body: any, cookie: string | undefined, ctx: Contexto): Promise<Salida> {
  const lang = idiomaDe(body?.lang);
  const d = await datos.conAcceso(db, String(body?.slug ?? ""), cookie, ctx.cuenta);
  if (!d) return no(403, M[lang].permiso);
  const e = d.equipo;
  const pregunta = limpio(body?.pregunta, 200);
  if (e.plan !== "completo" || !pregunta) return no(400, M[lang].datos);
  if ((await ctx.contar(`diag:preguntar:${e.slug}`, 86400)) > 30) return no(429, M[lang].muchos);
  const { informe } = await estadoInforme(db, e, body?.ola === 1 ? 1 : 2, ctx);
  const i = informe!;
  if (i.n < MINIMO_AREA) return ok({ texto: null });
  const T = TXT[lang];
  const nombreArea = (id: string) => (id === "mix" ? T.areasMix : (T.areas as Record<string, string>)[id]);
  // Al modelo solo van las sumas que ya se ven en el informe.
  const sumas = {
    team: e.nombre, answers: i.n, score15: +i.score.toFixed(1), weeklyPct: i.weekly, dataSafePct: i.dataOk, sayContextPct: i.say, doContextPct: i.does, weeklyHours: i.horas,
    before: i.antes && { score15: +i.antes.score.toFixed(1), weeklyPct: i.antes.weekly, dataSafePct: i.antes.dataOk },
    areas: i.grupos.map((g) => ({ area: nombreArea(g.id), answers: g.n, score15: +g.score.toFixed(1), dataSafePct: g.dataOk })),
    topTasks: i.tareas.map((x) => ({ task: (T.tasks as any)[x.area][x.task], area: nombreArea(x.area), hours: x.horas })),
    blockers: Object.fromEntries(T.o.block.map((b, k) => [b, i.block![k]])),
  };
  return ok({ texto: await responderPregunta(sumas, pregunta, lang, ctx.pedir) });
}
