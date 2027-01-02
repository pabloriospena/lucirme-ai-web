// Laboratorios: generar, comparar lo guardado (parte avanzada) y guardar lo editado.
// En producción exige cuenta y aplica el límite diario. En vista previa se puede probar sin cuenta y nada queda guardado.
import type { APIRoute } from "astro";
import { abreMiEquipo } from "../../lib/acceso-equipo.ts";
import { json, personaDe } from "../../lib/cuenta-peticion.ts";
import { hayBaseDeDatos, sql } from "../../lib/db.ts";
import { usuarioId } from "../../lib/progreso-db.ts";
import { frenarAbuso } from "../../lib/ia.ts";
import { capturar } from "../../lib/medicion.ts";
import { enVistaPrevia } from "../../data/en-venta.ts";
import { labDe, labVisible, USOS_POR_DIA, type Laboratorio } from "../../data/laboratorios.ts";
import {
  actualizarResultado, avanzadaAlGenerar, devolverUso, formatoDe, guardarResultado, hayLaboratorios, instruccionesDe, leerEntradas, mensajeDe, normalizar,
  premiarPrimerUso, puedeAbrir, reservarUso, resultadosDe, sistemaDe, soloAvanzada, tieneAvanzada, tituloDe, usosHoy,
  type Formato,
} from "../../lib/laboratorios.ts";
import { hayIA, pedirIA } from "../../lib/laboratorios-ia.ts";

export const prerender = false;

const falla = (error: string, status: number, extra: object = {}) => json({ error, ...extra }, status);

export const POST: APIRoute = async ({ locals, request }) => {
  const freno = await frenarAbuso(request, "laboratorios");
  if (freno) return freno;
  const cuerpo = await request.json().catch(() => ({}));
  const lab = labDe(cuerpo.lab);
  if (!lab || !labVisible(lab.slug)) return falla("no-disponible", 404);
  if (!hayBaseDeDatos()) return falla("sin-base", 503);
  const db = sql();
  if (!(await hayLaboratorios(db))) return falla("no-disponible", 503);

  const persona = await personaDe(locals).catch(() => undefined);
  const previa = enVistaPrevia();
  if (!persona && !previa) return falla("sin-sesion", 401);
  const uid = persona ? await usuarioId(persona) : undefined;
  if (!previa && !(await puedeAbrir(db, uid, lab)) && !(lab.soloPremium && (await abreMiEquipo(db, locals, lab.camino)))) return falla("bloqueado", 403);
  // En vista previa la parte avanzada queda abierta para poder probarla.
  const avanzada = Boolean(lab.avanzada) && (previa || (uid ? await tieneAvanzada(db, uid, lab) : false));

  if (cuerpo.accion === "guardar") {
    if (!uid) return falla("sin-sesion", 401);
    const r = cuerpo.resultado;
    if (!r || typeof r !== "object" || JSON.stringify(r).length > 30_000) return falla("no-valido", 400);
    return (await actualizarResultado(db, uid, cuerpo.id, r)) ? json({ guardado: true }) : falla("no-existe", 404);
  }

  if (!hayIA()) return falla("sin-ia", 503);

  let formato: Formato;
  let sistema: string | undefined;
  let mensaje: string;
  let entradas = {};

  if (cuerpo.accion === "tablero") {
    if (!avanzada || !lab.avanzada?.minimo) return falla("bloqueado", 403);
    const items = uid ? (await resultadosDe(db, uid, lab.slug)).map((f) => f.resultado) : (Array.isArray(cuerpo.items) ? cuerpo.items.slice(0, 20) : []);
    if (items.length < lab.avanzada.minimo) return falla("faltan", 400, { minimo: lab.avanzada.minimo });
    const instrucciones = await soloAvanzada(db, lab.slug);
    if (!instrucciones) return falla("no-disponible", 503);
    formato = lab.tipo === "hallazgos" ? "grupos" : "plan";
    sistema = sistemaDe(instrucciones, formato);
    mensaje = JSON.stringify(items.map((i: any) => (lab.tipo === "hallazgos"
      ? { hallazgos: (i?.hallazgos ?? []).filter((h: any) => h?.enTexto).map((h: any) => ({ hallazgo: h.hallazgo, cita: h.cita, codigo: h.entrevista })) }
      : { cargo: i?.cargo, empresa: i?.empresa, faltan: i?.faltan, preguntas: i?.preguntas }))).slice(0, 30_000);
    if (lab.tipo === "hallazgos") mensaje += `\n\nHay ${items.length} entrevistas.`;
  } else if (cuerpo.accion === "generar") {
    const leidas = leerEntradas(lab, cuerpo.entradas, avanzada);
    if ("falta" in leidas) return falla("falta", 400, { campo: leidas.falta });
    entradas = leidas.entradas;
    const instrucciones = await instruccionesDe(db, lab.slug, avanzadaAlGenerar(lab, avanzada));
    if (!instrucciones) return falla("no-disponible", 503);
    formato = formatoDe(lab);
    sistema = sistemaDe(instrucciones, formato === "diapositivas" && avanzadaAlGenerar(lab, avanzada) ? "diapositivasCompletas" : formato);
    mensaje = mensajeDe(lab, entradas, await extraDe(db, lab, cuerpo, avanzada, previa));
  } else return falla("no-valido", 400);

  let uso: number | null = null;
  if (uid) {
    uso = await reservarUso(db, uid, lab.slug);
    if (uso === null) return falla("limite", 429, { limite: USOS_POR_DIA });
  }
  const crudo = await pedirIA(sistema, mensaje);
  const resultado = normalizar(formato, crudo, entradas, avanzada);
  if (!resultado) {
    if (uid && uso !== null) await devolverUso(db, uid, lab.slug, uso);
    return falla("ia", 502);
  }

  let id: string | undefined;
  let puntos = 0;
  if (uid && cuerpo.accion === "generar") {
    const actualizado = cuerpo.id && (await actualizarResultado(db, uid, cuerpo.id, resultado));
    id = actualizado ? cuerpo.id : await guardarResultado(db, uid, lab.slug, tituloDe(lab, entradas, resultado), resultado);
    puntos = await premiarPrimerUso(db, uid, lab.slug).catch((e) => (console.warn("No se pudieron sumar las Luquitas del laboratorio", e), 0));
    await capturar("laboratorio_generado", uid, { camino: lab.camino, laboratorio: lab.slug }, persona!.email);
  }
  const quedan = uid ? Math.max(0, USOS_POR_DIA - (await usosHoy(db, uid, lab.slug))) : undefined;
  return json({ resultado, id, puntos, quedan });
};

// Lo que se le suma al pedido además de lo que escribió la persona.
const extraDe = async (db: ReturnType<typeof sql>, lab: Laboratorio, cuerpo: any, avanzada: boolean, previa: boolean) => {
  if (lab.tipo === "diapositivas" && typeof cuerpo.mensajeElegido === "string" && cuerpo.mensajeElegido) {
    return `La persona eligió este mensaje central. Déjalo como primera opción y arma las diapositivas con él.\n${cuerpo.mensajeElegido.slice(0, 300)}`;
  }
  if (lab.tipo === "video" && avanzada) {
    const [f] = await db`select secciones, publicado from contenido_pago where slug = 'atajos-visuales'`;
    // Solo los títulos de cada comando: la lista entera no cabe en el pedido.
    const comandos = (f?.publicado || previa) && Array.isArray(f?.secciones) ? f.secciones.map((s: any) => String(s?.titulo ?? "")).filter((x: string) => x.startsWith("/")) : [];
    if (comandos.length) return `## Lista de comandos de Atajos visuales\n${comandos.join("\n")}`;
    return "## Lista de comandos de Atajos visuales\nNo hay lista todavía. Deja comando vacío.";
  }
  return "";
};
