// Primer UTM de cada visita (Web v2, 9 dic 2026). Se guarda en una cookie y, al crear la cuenta, pasa a la cuenta.
// Solo se guarda fuente, medio y campaña, en minúsculas, sin tildes y sin signos (Reglas LuciRMe, sección 9).
// Nunca decide precios ni lo que se desbloquea: solo el camino de entrada y el mensaje de lo gratis.

export const COOKIE_UTM = "lucirme_utm";
export const VIDA_COOKIE_UTM = 60 * 60 * 24 * 30;

export interface Utm { source?: string; medium?: string; campaign?: string }

const SEPARADOR = "~";

export const limpiarUtm = (v: unknown): string =>
  typeof v === "string"
    ? v.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9_-]/g, "").slice(0, 40)
    : "";

/** Lee los UTM de una dirección. undefined si no trae ninguno que sirva. */
export const utmDeParametros = (p: URLSearchParams): Utm | undefined => {
  const source = limpiarUtm(p.get("utm_source"));
  const medium = limpiarUtm(p.get("utm_medium"));
  const campaign = limpiarUtm(p.get("utm_campaign"));
  if (!source && !medium && !campaign) return undefined;
  return { ...(source && { source }), ...(medium && { medium }), ...(campaign && { campaign }) };
};

export const utmACookie = (u: Utm): string => [u.source ?? "", u.medium ?? "", u.campaign ?? ""].join(SEPARADOR);

export const utmDeCookie = (valor: unknown): Utm | undefined => {
  if (typeof valor !== "string") return undefined;
  const [source, medium, campaign] = valor.split(SEPARADOR).map(limpiarUtm);
  if (!source && !medium && !campaign) return undefined;
  return { ...(source && { source }), ...(medium && { medium }), ...(campaign && { campaign }) };
};

// ---------------------------------------------------------------------------------------------
// Contenido dinámico mínimo (Pablo, 9 dic 2026). Sin UTM o con uno que no se reconoce, se ve el inicio de siempre.
// ---------------------------------------------------------------------------------------------

export interface Entrada {
  /** Slug del camino que se muestra primero. */
  camino?: string;
  /** La clase en vivo abierta se muestra en el inicio (sin cambiar nada más). */
  claseEnVivo?: boolean;
}

/** Fuentes que abren la clase en vivo, por ejemplo la comunidad de EAFIT. */
const FUENTES_CLASE = new Set(["eafit"]);

/**
 * Qué cambia en el inicio según el UTM. campaign con el slug de un camino abre ese camino.
 * utm_source=invitacion queda fuera: mostrar quién invitó pide decidir qué dato de esa persona se enseña.
 */
export const entradaPorUtm = (utm: Utm | undefined, slugsDeCaminos: string[]): Entrada => {
  if (!utm) return {};
  const e: Entrada = {};
  if (utm.campaign && slugsDeCaminos.includes(utm.campaign)) e.camino = utm.campaign;
  if (utm.source && FUENTES_CLASE.has(utm.source)) e.claseEnVivo = true;
  return e;
};
