// Próxima cita (28 dic 2026): la persona elige día y hora y pone el paso que sigue en su calendario.
// Las horas van sin zona, así el calendario usa la de la persona.

export interface DiaCita { fecha: string; texto: string }
export const HORAS_CITA = [{ hora: "08:00", texto: "8 a. m." }, { hora: "12:00", texto: "12 m." }, { hora: "18:00", texto: "6 p. m." }];
export const MINUTOS_CITA = 30;

const NOMBRES = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const sumar = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** Mañana, en tres días y el lunes que viene, sin repetir. */
export const diasCita = (hoy: Date): DiaCita[] => {
  const lunes = sumar(hoy, ((8 - hoy.getDay()) % 7) || 7);
  const dias = [sumar(hoy, 1), sumar(hoy, 3), lunes, sumar(hoy, 7)];
  const vistos = new Set<string>();
  return dias
    .filter((d) => !vistos.has(iso(d)) && Boolean(vistos.add(iso(d))))
    .slice(0, 3)
    .sort((a, b) => a.getTime() - b.getTime())
    .map((d) => ({ fecha: iso(d), texto: iso(d) === iso(sumar(hoy, 1)) ? "mañana" : `el ${NOMBRES[d.getDay()]} ${d.getDate()}` }));
};

export interface Cita { titulo: string; detalle: string; fecha: string; hora: string }

const sello = (fecha: string, hora: string, mas = 0) => {
  const d = new Date(Date.parse(`${fecha}T${hora}:00Z`) + mas * 60_000);
  return d.toISOString().replace(/[-:]|\.\d{3}Z/g, "");
};

export const urlGoogle = (c: Cita) => {
  const u = new URL("https://calendar.google.com/calendar/render");
  u.search = new URLSearchParams({ action: "TEMPLATE", text: c.titulo, dates: `${sello(c.fecha, c.hora)}/${sello(c.fecha, c.hora, MINUTOS_CITA)}`, details: c.detalle }).toString();
  return u.href;
};

export const archivoCita = (c: Cita, ahora = new Date()) => {
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//LuciRMe AI//Proxima cita//ES", "BEGIN:VEVENT",
    `UID:${sello(c.fecha, c.hora)}-${ahora.getTime()}@lucirme.com`, `DTSTAMP:${ahora.toISOString().replace(/[-:]|\.\d{3}/g, "")}`,
    `DTSTART:${sello(c.fecha, c.hora)}`, `DURATION:PT${MINUTOS_CITA}M`, `SUMMARY:${esc(c.titulo)}`, `DESCRIPTION:${esc(c.detalle)}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(c.titulo)}`, "TRIGGER:PT0M", "END:VALARM", "END:VEVENT", "END:VCALENDAR", "",
  ].join("\r\n");
};
