// La pantalla que sale al apuntarse a la clase gratis (Notion, Product · Plan para crecer en usuarios y engagement,
// acción 1, 31 dic 2026): agendarla, hacer un primer paso e invitar. Solo para la clase de data/clase-abierta.ts.
import { claseAbierta, type ClaseEnVivo } from "../data/clase-abierta.ts";

export const RUTA_LISTO = "/clases/listo";
/** Cuánto ocupa la clase en el calendario de la persona. */
export const MINUTOS_CLASE = 60;
/** Marca de la pestaña: la persona viene de apuntarse, no llegó por un enlace suelto. */
export const CLAVE_APUNTADO = "lucirme-clase-lista";

/** A dónde va quien se apunta a ese evento. Vacío si no es la clase abierta: se queda donde está. */
export const rutaListo = (slug: string | undefined, ahora: Date = new Date()): string => {
  const c = claseAbierta(ahora);
  return c && c.slug === slug ? `${RUTA_LISTO}?evento=${c.slug}` : "";
};

/** El enlace que se comparte para invitar a la clase. Las etiquetas UTM dicen que llegó por una invitación. */
export const enlaceInvitarClase = (origen: string, c: ClaseEnVivo, codigo: string): string => {
  const u = new URL("/clases", origen);
  u.search = new URLSearchParams({ ref: codigo, utm_source: "invitacion", utm_medium: "referido", utm_campaign: c.campana }).toString();
  return u.href;
};

const sello = (ms: number) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, "");
const fin = (c: ClaseEnVivo) => Date.parse(c.inicio) + MINUTOS_CLASE * 60_000;
const nombre = (c: ClaseEnVivo) => `Clase gratis LuciRMe AI: ${c.titulo}`;
const DETALLE = "En vivo con Pablo. Antes de la clase te escribimos con el enlace. https://lucirme.com/clases";

export const calendarioGoogle = (c: ClaseEnVivo): string => {
  const u = new URL("https://calendar.google.com/calendar/render");
  u.search = new URLSearchParams({ action: "TEMPLATE", text: nombre(c), dates: `${sello(Date.parse(c.inicio))}/${sello(fin(c))}`, details: DETALLE }).toString();
  return u.href;
};

/** Archivo .ics para iPhone, Outlook y los demás calendarios. Avisa una hora antes. */
export const calendarioArchivo = (c: ClaseEnVivo, ahora: Date = new Date()): string => {
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,");
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//LuciRMe AI//Clase//ES", "BEGIN:VEVENT",
    `UID:${c.slug}@lucirme.com`, `DTSTAMP:${sello(ahora.getTime())}`,
    `DTSTART:${sello(Date.parse(c.inicio))}`, `DTEND:${sello(fin(c))}`,
    `SUMMARY:${esc(nombre(c))}`, `DESCRIPTION:${esc(DETALLE)}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(nombre(c))}`, "TRIGGER:-PT1H", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR", "",
  ].join("\r\n");
};
