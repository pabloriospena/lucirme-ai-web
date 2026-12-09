// Eventos del camino de puntos para PostHog, enviados desde el servidor (Web v2, 9 dic 2026).
// Registro, primer paso, invitación con cuenta y canje solo se saben en el servidor. La invitación enviada se mide
// en el navegador, con el clic de Copiar mi enlace.
//
// Reglas LuciRMe sección 4: solo el host lucirme.com y sin Pablo. Por eso solo se envía desde producción y se marca
// interno a quien esté en POSTHOG_EXCLUIR_CORREOS (lista separada por comas). El correo no se envía a PostHog.
// El distinct_id es el id de la cuenta en Neon, nunca el correo. Si PostHog falla, la web sigue igual.

export type EventoMedicion = "registro_cuenta" | "primer_paso" | "invitacion_con_cuenta" | "canje_hecho";

const CLAVE_PUBLICA = "phc_kSyqfd9vkMePJjoH95yV9oPupWgV3de8zftzZLPtzzM7";
const DESTINO = "https://us.i.posthog.com/capture/";

const esInterno = (correo?: string) => {
  if (!correo) return false;
  const lista = (process.env.POSTHOG_EXCLUIR_CORREOS ?? "").split(",").map((c) => c.trim().toLowerCase()).filter(Boolean);
  return lista.includes(correo.toLowerCase());
};

/** Arma el cuerpo del evento. Aparte para poder probarlo sin red. */
export const cuerpoDeEvento = (evento: EventoMedicion, idCuenta: string, props: Record<string, unknown> = {}, correo?: string) => ({
  api_key: CLAVE_PUBLICA,
  event: evento,
  distinct_id: idCuenta,
  properties: { $host: "lucirme.com", interno: esInterno(correo), origen_evento: "servidor", ...props },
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
