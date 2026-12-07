import { clerkMiddleware } from "@clerk/astro/server";

const REDIRECTS = {
  "/soluciones/empresas": "/empresas",
  "/soluciones/profesionales": "/profesionales",
  "/soluciones/startups": "/empresas",
  "/soluciones/tecnologia+tunegocio": "/empresas",
  "/profesionales/product-managers": "/profesionales#product-managers",
  "/servicios": "/",
  "/rutas": "/recursos",
  "/educacion": "/recursos",
  "/atajos-ia": "/recursos/atajos-ia",
  "/content/sobremi": "/sobre-pablo",
  "/forms/pre-taller": "/",
  "/recursos/preventa-vol2": "/recursos",
  // Limpieza aprobada por Pablo el 7 dic 2026. Las páginas quedan archivadas como _nombre-anterior.astro.
  "/servicios/producto": "/camino/product-management",
  "/empresas/claude-l": "/empresas",
  "/empresas/claude-m": "/empresas",
  "/pagina-comercial": "/empresas",
  "/forms/checklist-sesion-enfoque": "/recursos",
  "/forms/guia-completa-pierde-tiempo": "/recursos",
  "/content/casosreales": "/sobre-pablo",
  "/content/como_funciona": "/recursos",
  "/content/precios": "/recursos",
};

// Rutas con contenido de clientes, talleres o respuestas de formularios: no deben indexarse.
const PRIVATE_PREFIXES = [
  "/soluciones-personalizadas/",
  "/propuestas/",
  "/presentaciones/",
  "/estudia-ia-basico/",
  "/estudia-ia-intermedio/",
  "/forms/",
  "/api/",
  "/portal/",
  // Planes y páginas comerciales anteriores. Se conservan, pero sin indexar (decisión de Pablo, 27 nov 2026).
  "/empresas/",
  "/soluciones/",
  "/servicios/",
  "/content/",
];

const PRIVATE_EXACT = [
  "/aliados",
  "/propuesta",
  "/portal",
  "/educacion",
  "/pagina-comercial",
  "/curso-presentaciones",
  "/presentaciones-con-ia",
  "/bot-presentaciones",
];

// Enlace de invitación: ?ref=CODIGO deja una cookie de 30 días. Cuenta cuando la persona crea su cuenta.
const guardarInvitacion = (context, url) => {
  const ref = url.searchParams.get("ref");
  if (ref && /^[A-Za-z0-9]{6,12}$/.test(ref)) {
    context.cookies.set("lucirme_ref", ref.toLowerCase(), { path: "/", maxAge: 60 * 60 * 24 * 30, sameSite: "lax", secure: url.protocol === "https:" });
  }
};

const isPrivate = (pathname) =>
  PRIVATE_PREFIXES.some((prefix) => pathname.startsWith(prefix)) ||
  PRIVATE_EXACT.includes(pathname);

const withRobotsHeader = async (pathname, run) => {
  const response = await run();
  if (response && isPrivate(pathname)) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  }
  return response;
};

export const onRequest = (context, next) => {
  const url = new URL(context.request.url);
  const pathname = url.pathname.replace(/(.)\/+$/, "$1");

  if (REDIRECTS[pathname]) {
    // Conserva los UTM de los enlaces de redes al redirigir.
    const destino = REDIRECTS[pathname];
    const [ruta, ancla] = destino.split("#");
    return context.redirect(ruta + url.search + (ancla ? "#" + ancla : ""), 301);
  }

  guardarInvitacion(context, url);

  const publishableKey = import.meta.env.PUBLIC_CLERK_PUBLISHABLE_KEY || process.env.PUBLIC_CLERK_PUBLISHABLE_KEY;
  const secretKey = import.meta.env.CLERK_SECRET_KEY || process.env.CLERK_SECRET_KEY;

  if (!publishableKey && !secretKey) {
    return withRobotsHeader(pathname, () => next());
  }

  return withRobotsHeader(pathname, () => clerkMiddleware()(context, next));
};
