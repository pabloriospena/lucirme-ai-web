import { clerkMiddleware } from "@clerk/astro/server";
import { esPaginaDeCliente, puedeVerPagina } from "./lib/acceso-clientes.ts";
import { personaPortal } from "./lib/portal-sesion.ts";
import { sql, hayBaseDeDatos } from "./lib/db.ts";
import { COOKIE_UTM, VIDA_COOKIE_UTM, utmACookie, utmDeCookie, utmDeParametros } from "./lib/utm.ts";
import { pideCuenta, urlRegistro } from "./lib/registro-paso.ts";
import { datosDePaso } from "./lib/paso-info.ts";
import { COOKIE_INTERNO, COOKIE_REGISTRO, productoDeRuta, visita } from "./lib/visita.ts";
import { monedaDe } from "./lib/premium.ts";
import { COOKIE_CORREOS, aceptarCorreosAlRegistrarse } from "./lib/casilla-registro.ts";
import { personaDe } from "./lib/cuenta-peticion.ts";
import { usuarioId } from "./lib/progreso-db.ts";
import { anotarApertura } from "./lib/recursos-aperturas.ts";
import { PRODUCTOS_TEMPORADA, cabecerasPrivadas, esRutaSecreta } from "./lib/temporada/privado.ts";
import { COOKIE_PUERTA, esPuerta } from "./lib/entrada.ts";

// Solo para páginas que todavía existen. Las que ya no existen van en redirects de astro.config.mjs,
// porque en Vercel el middleware responde 404 cuando la ruta no existe.
const REDIRECTS = {
  "/rutas": "/recursos",
  // Tiene página porque el signo + no se admite en redirects de Vercel.
  "/soluciones/tecnologia+tunegocio": "/empresas",
  "/atajos-ia": "/recursos/atajos-ia",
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
  "/propuesta-express/",
  "/comparador-proveedores/",
  "/al-peso/",
  "/equipo/",
  "/metas/",
  "/diagnostico-ia/",
  "/d/",
  ...PRODUCTOS_TEMPORADA.map((p) => `/${p}/`),
  // Planes y páginas comerciales anteriores. Se conservan, pero sin indexar (decisión de Pablo, 27 nov 2026).
  "/empresas/",
  "/soluciones/",
  "/servicios/",
  "/content/",
];

const PRIVATE_EXACT = [
  "/aliados",
  "/acompanamiento",
  "/comparador-proveedores",
  "/proyectos/reto",
  "/metas",
  "/diagnostico-ia",
  "/oferta",
  "/clases/listo",
  "/entrada",
  ...PRODUCTOS_TEMPORADA.map((p) => `/${p}`),
  "/al-peso",
  "/propuesta-express",
  "/propuesta",
  "/portal",
  "/equipo",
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

// Primer UTM de la visita: se guarda una sola vez y pasa a la cuenta al registrarse (api/cuenta/origen).
const guardarUtm = (context, url) => {
  if (context.cookies.get(COOKIE_UTM)) return;
  const utm = utmDeParametros(url.searchParams);
  if (utm) context.cookies.set(COOKIE_UTM, utmACookie(utm), { path: "/", maxAge: VIDA_COOKIE_UTM, sameSite: "lax", secure: url.protocol === "https:" });
};

// Navegadores del equipo: se marcan una vez con ?interno=1 y se quitan con ?interno=0. Sin ciudad ni correo.
const guardarInterno = (context, url) => {
  const marca = url.searchParams.get("interno");
  if (marca === "1") context.cookies.set(COOKIE_INTERNO, "1", { path: "/", maxAge: 60 * 60 * 24 * 400, sameSite: "lax", secure: url.protocol === "https:" });
  if (marca === "0") context.cookies.delete(COOKIE_INTERNO, { path: "/" });
};

// Lo que medicion.ts necesita de la visita para sus eventos.
const datosDeVisita = (context) => {
  const url = new URL(context.request.url);
  const utm = utmDeCookie(context.cookies.get(COOKIE_UTM)?.value) ?? utmDeParametros(url.searchParams) ?? {};
  const desde = datosDePaso(context.cookies.get(COOKIE_REGISTRO)?.value ?? "");
  const producto = productoDeRuta(url.pathname);
  const invito = url.searchParams.get("ref") ?? context.cookies.get("lucirme_ref")?.value;
  const puerta = context.cookies.get(COOKIE_PUERTA)?.value;
  return {
    moneda: monedaDe(context.isPrerendered ? null : context.request.headers.get("x-vercel-ip-country"), url.searchParams.get("moneda")),
    ...(utm.campaign === "vitrina" && /^[A-Za-z0-9]{6,12}$/.test(invito ?? "") && { impulsor: invito.toLowerCase() }),
    ...(producto && { producto }),
    ...(esPuerta(puerta) && { puerta }),
    interno: context.cookies.get(COOKIE_INTERNO)?.value === "1",
    ...(utm.source && { utm_source: utm.source }),
    ...(utm.medium && { utm_medium: utm.medium }),
    ...(utm.campaign && { utm_campaign: utm.campaign }),
    ...(desde && { camino: desde.camino, paso: desde.paso }),
  };
};

const isPrivate = (pathname) =>
  PRIVATE_PREFIXES.some((prefix) => pathname.startsWith(prefix)) ||
  PRIVATE_EXACT.includes(pathname);

// Propuestas y páginas personalizadas: piden sesión y permiso. Ante cualquier fallo se quedan cerradas.
const abrirPaginaDeCliente = async (context, next) => {
  const ruta = context.url.pathname.replace(/(.)\/+$/, "$1");
  if (!context.locals.auth?.().userId) {
    return context.redirect("/sign-in?redirect_url=" + encodeURIComponent(ruta), 302);
  }
  let permitido = false;
  try {
    const persona = await personaPortal(context.locals);
    if (persona && hayBaseDeDatos()) permitido = await puedeVerPagina(sql(), persona, ruta);
  } catch (error) {
    console.error("[paginas-de-clientes]", error);
  }
  if (!permitido) return new Response("Esta página es privada. Entra con el correo autorizado.", { status: 403, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  const respuesta = await next();
  respuesta.headers.set("Cache-Control", "private, no-store");
  return respuesta;
};

// Pasos gratis desde el 2: sin sesión, primero el registro y de vuelta al mismo paso.
const pedirCuenta = async (context, next) => {
  if (!context.locals.auth?.().userId) {
    return context.redirect(urlRegistro(context.url.pathname.replace(/(.)\/+$/, "$1") + context.url.search), 302);
  }
  const respuesta = await next();
  respuesta.headers.set("Cache-Control", "private, no-store");
  return respuesta;
};

// Casilla de correos marcada al crear la cuenta: se aplica en la primera página con sesión, use la plantilla que use.
// La cookie se borra solo cuando el consentimiento quedó guardado. Un fallo aquí nunca tumba la página.
const aplicarCasillaDeRegistro = async (context) => {
  try {
    const p = await personaDe(context.locals);
    if (!p || !hayBaseDeDatos()) return;
    const desde = context.cookies.get(COOKIE_REGISTRO)?.value;
    const resultado = await aceptarCorreosAlRegistrarse(sql(), { usuarioId: await usuarioId(p), email: p.email, desde });
    if (resultado !== "sin-guardar") context.cookies.delete(COOKIE_CORREOS, { path: "/" });
  } catch (error) {
    console.warn("[casilla-registro]", error);
  }
};

const withRobotsHeader = async (pathname, run) => {
  const response = await run();
  if (response && isPrivate(pathname)) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  }
  if (response && (esRutaSecreta(pathname) || pathname.startsWith("/diagnostico-ia/mio/"))) cabecerasPrivadas(response.headers);
  return response;
};

const atender = (context, next) => {
  const url = new URL(context.request.url);
  const pathname = url.pathname.replace(/(.)\/+$/, "$1");

  if (REDIRECTS[pathname]) {
    // Conserva los UTM de los enlaces de redes al redirigir.
    const destino = REDIRECTS[pathname];
    const [ruta, ancla] = destino.split("#");
    return context.redirect(ruta + url.search + (ancla ? "#" + ancla : ""), 301);
  }

  guardarInvitacion(context, url);
  guardarUtm(context, url);
  guardarInterno(context, url);

  const publishableKey = import.meta.env.PUBLIC_CLERK_PUBLISHABLE_KEY || process.env.PUBLIC_CLERK_PUBLISHABLE_KEY;
  const secretKey = import.meta.env.CLERK_SECRET_KEY || process.env.CLERK_SECRET_KEY;

  // routePattern es la ruta que Astro resolvió, así una dirección codificada no se salta la comprobación.
  const deCliente = esPaginaDeCliente(context.routePattern ?? pathname) || esPaginaDeCliente(pathname);

  if (!publishableKey && !secretKey) {
    if (deCliente) return new Response("Página no disponible.", { status: 503 });
    return withRobotsHeader(pathname, () => next());
  }

  const conControl = deCliente ? abrirPaginaDeCliente : pideCuenta(pathname) ? pedirCuenta : null;
  const conCasilla = context.request.method === "GET" && !pathname.startsWith("/api/") && context.cookies.get(COOKIE_CORREOS)?.value === "1";
  const clerk = conCasilla
    ? clerkMiddleware(async (auth, ctx, sigue) => {
        await aplicarCasillaDeRegistro(ctx);
        return conControl ? conControl(ctx, sigue) : sigue();
      })
    : conControl
      ? clerkMiddleware((auth, ctx, sigue) => conControl(ctx, sigue))
      : clerkMiddleware();
  return withRobotsHeader(pathname, () => clerk(context, next));
};

// Lo más abierto de /recursos: se anota después de armar la página. Las prerenderizadas no tienen petición que mirar.
const atenderYContar = async (context, next) => {
  const respuesta = await atender(context, next);
  if (respuesta && !context.isPrerendered) {
    const ip = (context.request.headers.get("x-forwarded-for") || "anon").split(",")[0].trim();
    await anotarApertura(context.request, respuesta.status, visita.getStore()?.interno === true, ip);
  }
  return respuesta;
};

export const onRequest = (context, next) => visita.run(datosDeVisita(context), () => atenderYContar(context, next));
