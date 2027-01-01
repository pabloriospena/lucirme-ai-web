// Invitar justo después de un resultado (31 dic 2026, Notion, Product · Plan para crecer en usuarios y engagement).
// Los puntos no cambian: entran como siempre, cuando la otra persona crea su cuenta con el enlace y hace un primer paso.
// Sin imports de servidor: lo usa el navegador.

export type LugarInvitacion = "paso" | "diagnostico" | "informe";

export const TEXTO_PASO = "Muéstraselo a alguien que haga esta tarea. Ganas 100 puntos cuando crea su cuenta con tu enlace y hace un primer paso.";
export const MENSAJE_PASO = "Estoy probando este paso gratis con IA. Te puede servir.";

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
