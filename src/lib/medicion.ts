// Eventos del camino de puntos para PostHog, enviados desde el servidor (Web v2, 9 dic 2026).
// Registro, primer paso, invitación con cuenta y canje solo se saben en el servidor. La invitación enviada se mide
// en el navegador, con el clic de Copiar mi enlace.
//
// Reglas LuciRMe sección 4: solo el host lucirme.com y sin Pablo. Por eso solo se envía desde producción y se marca
// interno a quien esté en POSTHOG_EXCLUIR_CORREOS (lista separada por comas). El correo no se envía a PostHog.
// El distinct_id es el id de la cuenta en Neon, nunca el correo. Si PostHog falla, la web sigue igual.

export type EventoMedicion =
  // Ruta guardada desde las preguntas al registrarse (30 dic 2026). Sin las respuestas.
  | "ruta_guardada"
  // Inscripciones a clases que el servidor aceptó (1 ene 2027, lib/medir-inscripcion.ts).
  | "avisarme_clase" | "evento_inscripcion"
  | "registro_cuenta" | "primer_paso" | "invitacion_con_cuenta" | "canje_hecho"
  // Premium de personas (corte B, 17 dic 2026): solo el servidor sabe cuándo se confirma o se cancela.
  | "suscripcion_confirmada" | "suscripcion_canjeada" | "suscripcion_cancelada"
  // Sesiones de Premium (corte C, 18 dic 2026): entrar a la sesión en vivo y mandar un caso.
  | "sesion_entrada" | "caso_enviado"
  // Sugerencias con progreso (Plan con IA, cortes 3 y 4, 19 dic 2026). sugerencia_mostrada se mide en el navegador.
  | "sugerencia_agregada" | "sugerencia_descartada" | "sugerencia_avance" | "sugerencia_hecha"
  // LuciRMe Descubre (21 dic 2026). prueba_vista, prueba_probar_click, prueba_enlace_click, prueba_compartida y
  // prueba_error_formulario se miden en el navegador.
  // Comparador de cotizaciones que funciona solo (24 dic 2026).
  | "comparativo_generado" | "comparativo_abierto"
  // Metas y propósitos (26 dic 2026). En el navegador se miden metas_compartida, metas_regreso, metas_planes_vistos,
  // metas_plan_elegido, metas_regalo_elegido, metas_pago_iniciado, metas_empezar_tocado y metas_primera_iniciada.
  | "metas_creada" | "metas_primer_avance" | "metas_pago" | "metas_codigo_activado" | "metas_canje_puntos"
  // Salida al checkout y pago que el proveedor rechazó (30 dic 2026).
  | "metas_checkout_abierto" | "metas_pago_rechazado" | "checkout_abierto"
  // Compras confirmadas por el aviso del proveedor (pagos/medir-compra.ts).
  | "compra_confirmada"
  | "prueba_empezada" | "prueba_enviada" | "prueba_validada" | "prueba_anulada" | "prueba_aviso_inscrito";

import { visita } from "./visita.ts";

const CLAVE_PUBLICA = "phc_kSyqfd9vkMePJjoH95yV9oPupWgV3de8zftzZLPtzzM7";
const DESTINO = "https://us.i.posthog.com/capture/";

const esInterno = (correo?: string) => {
  if (!correo) return false;
  const lista = (process.env.POSTHOG_EXCLUIR_CORREOS ?? "").split(",").map((c) => c.trim().toLowerCase()).filter(Boolean);
  return lista.includes(correo.toLowerCase());
};

// PostHog marca como bot un evento sin navegador, salvo que venga de una librería de servidor. Con $lib
// posthog-node los eventos del servidor no quedan escondidos por el filtro de bots (Reglas, sección 4).
const DE_SERVIDOR = { $host: "lucirme.com", $lib: "posthog-node", origen_evento: "servidor" };

/** Arma el cuerpo del evento. Aparte para poder probarlo sin red. */
// Al crear la cuenta: con qué UTM llegó y desde qué paso la pidió.
const deRegistro = (evento: EventoMedicion) => {
  if (evento !== "registro_cuenta") return {};
  const { interno, moneda, impulsor, ...datos } = visita.getStore() ?? {};
  // Mismo nombre que en el navegador para ver por negocio.
  return { ...datos, ...(impulsor && { impulsor_codigo: impulsor }) };
};

export const cuerpoDeEvento = (evento: EventoMedicion, idCuenta: string, props: Record<string, unknown> = {}, correo?: string) => ({
  api_key: CLAVE_PUBLICA,
  event: evento,
  distinct_id: idCuenta,
  properties: { ...DE_SERVIDOR, interno: esInterno(correo) || Boolean(visita.getStore()?.interno), ...deRegistro(evento), ...props },
});

export const medicionActiva = () => process.env.VERCEL_ENV === "production" || process.env.MEDICION_FORZAR === "1";

export const capturar = async (evento: EventoMedicion, idCuenta: string, props: Record<string, unknown> = {}, correo?: string) => {
  if (!medicionActiva()) return;
  try {
    await fetch(DESTINO, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cuerpoDeEvento(evento, idCuenta, props, correo)),
      signal: AbortSignal.timeout(2000),
    });
  } catch (e) {
    console.warn("[medicion] No se pudo enviar", evento, e);
  }
};

// LuciRMe Teams para empresas (definición del 15 dic 2026, sección 9): eventos del recorrido de cada empresa con producto = teams.
// El distinct_id es la empresa (teams_<id del equipo>), nunca una persona ni su correo, y la empresa va también como grupo.
// Sin grabación de pantallas: /equipo no carga PostHog en el navegador. Mismas reglas de producción e internos que arriba.
export type EventoTeams =
  | "onboarding_bloque_completado" | "plan_generado" | "plan_generado_fallido" | "plan_aprobado" | "mejorar_plan_abierto"
  | "pago_iniciado" | "pago_confirmado" | "renovacion" | "plan_cambiado" | "cancelacion" | "invitacion_enviada"
  | "invitacion_aceptada" | "evidencia_creada" | "evidencia_validada" | "revision_pedida" | "ajuste_plan_resuelto"
  | "sugerencia_agregada" | "sugerencia_descartada" | "sugerencia_avance" | "sugerencia_hecha"
  | "bloque_agregado" | "bloque_descartado" | "bloque_solicitado"
  // Entradas al mapa de IA y a cada proyecto guiado (30 dic 2026).
  | "mapa_abierto" | "proyecto_abierto";

export const cuerpoDeEventoTeams = (evento: EventoTeams, equipoId: string, props: Record<string, unknown> = {}, correo?: string) => ({
  api_key: CLAVE_PUBLICA,
  event: evento,
  distinct_id: `teams_${equipoId}`,
  properties: {
    ...DE_SERVIDOR, interno: esInterno(correo) || Boolean(visita.getStore()?.interno), producto: "teams", $groups: { empresa: equipoId }, ...props,
  },
});

export const capturarTeams = async (evento: EventoTeams, equipoId: string, props: Record<string, unknown> = {}, correo?: string) => {
  if (!medicionActiva()) return;
  try {
    await fetch(DESTINO, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cuerpoDeEventoTeams(evento, equipoId, props, correo)),
      signal: AbortSignal.timeout(2000),
    });
  } catch (e) {
    console.warn("[medicion] No se pudo enviar", evento, e);
  }
};
