// Propuesta Express: genera la propuesta con IA a partir de notas o audios, la abre con pago, puntos o plan y la guarda.
// Lo que no está abierto no sale del servidor: solo la vista parcial.
import type { APIRoute } from "astro";
import { json, personaDe } from "../../../lib/cuenta-peticion.ts";
import { hayBaseDeDatos, sql } from "../../../lib/db.ts";
import { usuarioId } from "../../../lib/progreso-db.ts";
import { contar } from "../../../lib/limite.ts";
import { capturar } from "../../../lib/medicion.ts";
import { registrarAutorizacion } from "../../../lib/autorizaciones.ts";
import { enVistaPrevia } from "../../../data/en-venta.ts";
import { hayIA, pedirIA } from "../../../lib/laboratorios-ia.ts";
import {
  abrirConPuntos, abrirConSaldo, actualizarResultado, BORRADORES_POR_DIA, BORRADORES_POR_DIA_PLAN, estadoCuenta, generadosHoy,
  guardarResultado, hayAutoservicio, leerResultado,
} from "../../../lib/autoservicio/resultados.ts";
import { verificarPagoServicio } from "../../../lib/autoservicio/cobro.ts";
import { audioValido, transcribir } from "../../../lib/autoservicio/transcribir.ts";
import { CANJE_PROPUESTA } from "../../../lib/propuesta-canje.ts";
import { mensajeDe, normalizar, SERVICIO, SISTEMA, vistaParcial } from "../../../lib/propuesta/propuesta.ts";
import { normalizarMarca } from "../../../lib/propuesta/word.ts";

export const prerender = false;

const MAX_NOTAS = 20_000;
const falla = (error: string, status: number) => json({ error }, status);

const quien = async (locals: any) => {
  const persona = await personaDe(locals).catch(() => undefined);
  if (!persona) return undefined;
  return { persona, usuario: { id: await usuarioId(persona), clerkUserId: persona.clerkUserId } };
};

const salida = (fila: { id: string; resultado: any; desbloqueado_por: string | null }) =>
  fila.desbloqueado_por
    ? { id: fila.id, bloqueada: false, propuesta: fila.resultado }
    : { id: fila.id, bloqueada: true, parcial: vistaParcial(fila.resultado) };

export const GET: APIRoute = async ({ locals, url }) => {
  if (!hayBaseDeDatos()) return falla("sin-base", 503);
  const db = sql();
  if (!(await hayAutoservicio(db))) return falla("no-disponible", 503);
  const yo = await quien(locals);
  if (!yo) return falla("sin-sesion", 401);
  const tx = url.searchParams.get("tx");
  let id = url.searchParams.get("id") ?? "";
  let pago: string | undefined;
  if (tx) {
    const r = await verificarPagoServicio(db, tx).catch((e) => (console.warn("[propuesta] No se pudo verificar el pago", e), undefined));
    pago = r && (r.estado === "aplicado" || r.estado === "repetido") && r.usuarioId === yo.usuario.id ? "aplicado" : "pendiente";
    if (r?.usuarioId === yo.usuario.id && r.resultadoId) id = r.resultadoId;
  }
  const fila = id ? await leerResultado(db, yo.usuario.id, SERVICIO, id) : undefined;
  return json({ pago, resultado: fila ? salida(fila) : null, cuenta: await estadoCuenta(db, yo.usuario.id, SERVICIO) });
};

export const POST: APIRoute = async ({ locals, request }) => {
  const ip = (request.headers.get("x-forwarded-for") || "anon").split(",")[0].trim();
  if ((await contar(`propuesta:m:${ip}`, 60)) > 12 || (await contar(`propuesta:d:${ip}`, 86400)) > 120) {
    return falla("Hiciste muchas solicitudes seguidas. Intenta de nuevo en un rato.", 429);
  }
  const esFormulario = (request.headers.get("content-type") ?? "").includes("multipart/form-data");
  const form = esFormulario ? await request.formData().catch(() => undefined) : undefined;
  const cuerpo: any = esFormulario ? Object.fromEntries(form?.entries() ?? []) : await request.json().catch(() => ({}));
  const accion = esFormulario ? "generar" : cuerpo.accion;

  const yo = await quien(locals);
  const previa = enVistaPrevia();
  const hayBase = hayBaseDeDatos() && (await hayAutoservicio(sql()).catch(() => false));
  // En vista previa se puede generar sin cuenta para probar la IA. No se guarda nada.
  const pruebaSinCuenta = previa && !yo && accion === "generar";
  if (!yo && !pruebaSinCuenta) return falla("sin-sesion", 401);
  if (!hayBase && !pruebaSinCuenta) return falla("no-disponible", 503);

  if (accion === "generar") {
    if (cuerpo.autorizo !== "true" && cuerpo.autorizo !== true) return falla("Marca la casilla para continuar.", 400);
    if (!hayIA()) return falla("En este momento no podemos generar propuestas. Intenta más tarde.", 503);
    const vendedor = typeof cuerpo.vendedor === "string" ? cuerpo.vendedor.trim().slice(0, 160) : "";
    let notas = typeof cuerpo.notas === "string" ? cuerpo.notas.trim().slice(0, MAX_NOTAS) : "";

    let cuenta: Awaited<ReturnType<typeof estadoCuenta>> | undefined;
    if (yo) {
      const db = sql();
      cuenta = await estadoCuenta(db, yo.usuario.id, SERVICIO);
      const tope = cuenta.planHasta ? BORRADORES_POR_DIA_PLAN : BORRADORES_POR_DIA;
      if (!previa && (await generadosHoy(db, yo.usuario.id, SERVICIO)) >= tope) return falla(`Llegaste a las ${tope} propuestas de hoy. Mañana puedes crear más.`, 429);
    }

    const audio = cuerpo.audio;
    if (audio instanceof File && audio.size > 0) {
      if (!audioValido(audio)) return falla("El audio debe pesar menos de 4 MB. Prueba con una parte más corta o pega el texto.", 413);
      const texto = await transcribir(audio);
      if (!texto) return falla("No pudimos leer el audio. Intenta de nuevo o pega el texto.", 502);
      notas = [notas, texto].filter(Boolean).join("\n").slice(0, MAX_NOTAS);
    }
    if (notas.length < 40) return falla("Cuéntanos un poco más. Pega tus notas o sube un audio.", 400);

    const propuesta = normalizar(await pedirIA(SISTEMA, mensajeDe(notas, vendedor)));
    if (!propuesta) return falla("No pudimos armar la propuesta con estas notas. Intenta de nuevo.", 502);
    if (!yo || !hayBase) return json({ resultado: { id: null, bloqueada: false, propuesta }, prueba: true });

    const db = sql();
    const id = await guardarResultado(db, yo.usuario.id, SERVICIO, propuesta.titulo, propuesta);
    await registrarAutorizacion(yo.persona.email, "propuesta");
    // Con plan se abre sola. Un pago suelto sin usar lo aplica la persona cuando quiera.
    if (cuenta?.planHasta && cuenta.quedanPlan > 0) await abrirConSaldo(db, yo.usuario.id, SERVICIO, id);
    await capturar("propuesta_generada", yo.usuario.id, { con_audio: audio instanceof File && audio.size > 0 }, yo.persona.email);
    const fila = (await leerResultado(db, yo.usuario.id, SERVICIO, id))!;
    return json({ resultado: salida(fila), cuenta: await estadoCuenta(db, yo.usuario.id, SERVICIO) });
  }

  const db = sql();
  const usuario = yo!.usuario;
  const id = typeof cuerpo.id === "string" ? cuerpo.id : "";

  if (accion === "abrir") {
    // Solo en vista previa, donde no hay llaves de Wompi: abre sin cobrar para poder probar el resto.
    if (cuerpo.con === "prueba" && previa) {
      await db`update servicio_resultados set desbloqueado_por = 'pago', desbloqueado_at = now()
        where id = ${id} and usuario_id = ${usuario.id} and servicio = ${SERVICIO} and desbloqueado_por is null`.catch(() => []);
      const probada = await leerResultado(db, usuario.id, SERVICIO, id);
      return probada ? json({ resultado: salida(probada) }) : falla("No encontramos esa propuesta.", 404);
    }
    const r = cuerpo.con === "puntos"
      ? await abrirConPuntos(db, usuario, SERVICIO, id, CANJE_PROPUESTA)
      : await abrirConSaldo(db, usuario.id, SERVICIO, id);
    if (r === "no-existe") return falla("No encontramos esa propuesta.", 404);
    if (r === "sin-saldo") return falla(cuerpo.con === "puntos" ? "No te alcanzan las Luquitas." : "No tienes un pago ni un plan activo.", 402);
    if (r === "reintentar") return falla("No pudimos canjear tus Luquitas. Intenta de nuevo.", 409);
    if (r === "abierto") await capturar("propuesta_abierta", usuario.id, { con: cuerpo.con === "puntos" ? "puntos" : "saldo" }, yo!.persona.email);
    const fila = (await leerResultado(db, usuario.id, SERVICIO, id))!;
    return json({ resultado: salida(fila), cuenta: await estadoCuenta(db, usuario.id, SERVICIO) });
  }

  if (accion === "guardar") {
    const p = normalizar(cuerpo.propuesta);
    if (!p) return falla("La propuesta necesita un título y al menos una cosa que incluye.", 400);
    return (await actualizarResultado(db, usuario.id, SERVICIO, id, p.titulo, p)) ? json({ guardado: true }) : falla("No encontramos esa propuesta.", 404);
  }

  if (accion === "marca") {
    const marca = normalizarMarca(cuerpo.marca);
    await db`insert into servicio_marca (usuario_id, datos) values (${usuario.id}, ${JSON.stringify(marca)}::jsonb)
      on conflict (usuario_id) do update set datos = excluded.datos, actualizado_at = now()`;
    return json({ guardado: true });
  }

  return falla("no-valido", 400);
};
