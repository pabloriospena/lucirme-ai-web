// Medición de LuciRMe Descubre (Notion, Growth, 21 dic 2026): cada evento de una prueba lleva el proyecto, el tipo,
// de dónde venía la persona, por dónde entró a la sección y si su cuenta es nueva. Nunca el correo ni lo que escribió.
import type { Db } from "./cuenta-datos.ts";
import { COOKIE_UTM, utmDeCookie, utmDeParametros, type Utm } from "./utm.ts";
import { COOKIE_DESDE, LUGARES, type Lugar, type Prueba } from "../data/pruebas.ts";

interface Cookies {
  get(nombre: string): { value: string } | undefined;
  set(nombre: string, valor: string, opciones?: Record<string, unknown>): void;
}

const esLugar = (v: unknown): v is Lugar => (LUGARES as readonly string[]).includes(v as string);

/** Por dónde entró: lo dice ?desde= y se recuerda un día. Sin eso, entrada directa. */
export const lugarDeEntrada = (url: URL, cookies: Cookies): Lugar => {
  const pedido = url.searchParams.get("desde");
  if (esLugar(pedido)) {
    cookies.set(COOKIE_DESDE, pedido, { path: "/", maxAge: 60 * 60 * 24, sameSite: "lax", secure: url.protocol === "https:" });
    return pedido;
  }
  const guardado = cookies.get(COOKIE_DESDE)?.value;
  return esLugar(guardado) ? guardado : "directo";
};

/** El primer UTM de esta visita, si lo hubo. */
export const utmDeVisita = (url: URL, cookies: Cookies): Utm | undefined =>
  utmDeCookie(cookies.get(COOKIE_UTM)?.value) ?? utmDeParametros(url.searchParams);

/** El origen guardado en la cuenta y si la cuenta se creó en las últimas 24 horas. */
export const datosDeCuenta = async (db: Db, usuarioId: string): Promise<{ nueva: boolean; utm?: Utm }> => {
  const [u] = await db`
    select origen_utm_source as source, origen_utm_medium as medium, origen_utm_campaign as campaign,
      created_at > now() - interval '24 hours' as nueva
    from usuarios where id = ${usuarioId}`;
  const utm = u && (u.source || u.medium || u.campaign) ? { source: u.source, medium: u.medium, campaign: u.campaign } as Utm : undefined;
  return { nueva: u?.nueva === true, utm };
};

export const propsDeMedicion = (p: { prueba: Pick<Prueba, "slug" | "tipo">; lugar: Lugar; utm?: Utm; cuentaNueva?: boolean }) => ({
  proyecto: p.prueba.slug,
  tipo: p.prueba.tipo,
  lugar: p.lugar,
  origen: p.utm?.source || "directo",
  origen_medio: p.utm?.medium || null,
  origen_campana: p.utm?.campaign || null,
  ...(p.cuentaNueva !== undefined && { cuenta_nueva: p.cuentaNueva }),
});
