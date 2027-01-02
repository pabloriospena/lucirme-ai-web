// Invitar justo después de un resultado (31 dic 2026, Notion, Product · Plan para crecer en usuarios y engagement).
// Los puntos no cambian: entran como siempre, cuando la otra persona crea su cuenta con el enlace y hace un primer paso.
// Sin imports de servidor: lo usa el navegador.

export type LugarInvitacion = "paso" | "diagnostico" | "comparativo" | "metas" | "juntos";

export const TEXTO_PASO = "Muéstraselo a alguien que haga esta tarea. Ganas 100 Luquitas cuando crea su cuenta con tu enlace y hace un primer paso.";
export const MENSAJE_PASO = "Estoy probando este paso gratis con IA. Te puede servir.";

// Comparativo y Metas (filas 4 y 5 de la propuesta, 1 ene 2027).
export const TEXTO_COMPARATIVO = "¿Alguien más cotiza contigo? Envíale la herramienta.";
export const MENSAJE_COMPARATIVO = "Con esta herramienta comparo las cotizaciones de mis proveedores. Te puede servir.";
export const TEXTO_METAS = (puntos: number) => `Invita a alguien a armar las suyas. Ganas ${puntos} Luquitas cuando paga su plan.`;
export const MENSAJE_METAS = "Estoy armando mis metas del año en LuciRMe AI. Te puede servir.";
/** La de Metas sale solo desde el 6 de enero de 2027, hora de Colombia, cuando termina la campaña. */
export const DESDE_METAS = "2027-01-06T00:00:00-05:00";
export const invitaEnMetas = (ahora: Date = new Date()) => ahora.getTime() >= Date.parse(DESDE_METAS);

/** El enlace que se comparte. Sin código es el enlace normal: las etiquetas UTM igual dicen de dónde salió. */
export const enlaceInvitar = (origen: string, ruta: string, lugar: LugarInvitacion, codigo?: string) => {
  const u = new URL(ruta, origen);
  if (codigo) u.searchParams.set("ref", codigo);
  u.searchParams.set("utm_source", "invitacion");
  u.searchParams.set("utm_medium", "referido");
  u.searchParams.set("utm_campaign", lugar);
  return u.href;
};

interface PasoBuscable { url: string; urlCorta?: string; acceso?: string; soloPremium?: boolean; proximamente?: boolean }

const sinConsulta = (url: string) => url.split(/[?#]/)[0].replace(/(.)\/+$/, "$1");

/** Si la ruta es un paso gratis de un camino. Los de pago y los de Premium no se ofrecen como gratis. */
export const esPasoInvitable = (ruta: string, caminos: { pasos: PasoBuscable[] }[]) => {
  const buscada = sinConsulta(ruta);
  return caminos.some((c) => c.pasos.some((p) =>
    !p.soloPremium && !p.proximamente && (p.acceso ?? "gratis") === "gratis" &&
    [p.url, p.urlCorta].some((u) => u && sinConsulta(u) === buscada)));
};
