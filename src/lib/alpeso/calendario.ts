// Recordatorios de las obligaciones en el calendario de la persona: un enlace a Google Calendar o un archivo .ics.
// Al Peso no entra al calendario: la persona agrega el evento.
import { activa, fechaDe, moverDias, moverMes, pesos, tocaEn, type Obligacion } from "./movimientos.ts";

const TABLERO = "https://lucirme.com/al-peso/tablero";

/** La primera fecha que falta: desde este mes, saltando lo pagado y los meses en que no toca. */
export const siguienteVence = (o: Obligacion, hoy: string) => {
  let mes = hoy.slice(0, 7);
  for (let i = 0; i < 13; i++, mes = moverMes(mes, 1)) {
    const fecha = fechaDe(mes, o.dia);
    if (fecha >= hoy && !o.pagos[mes] && tocaEn(o, mes)) return fecha;
  }
  return fechaDe(mes, o.dia);
};
/** Ya terminó de pagarse. */
const terminada = (o: Obligacion, hoy: string) => !activa(o, siguienteVence(o, hoy).slice(0, 7)) && Boolean(o.ultima);

/** Cada mes el mismo día. En meses más cortos cae en el último. */
export const repeticion = (dia: number) =>
  dia <= 28 ? `FREQ=MONTHLY;BYMONTHDAY=${dia}`
    : dia >= 31 ? "FREQ=MONTHLY;BYMONTHDAY=-1"
    : `FREQ=MONTHLY;BYMONTHDAY=${Array.from({ length: dia - 27 }, (_, i) => 28 + i).join(",")};BYSETPOS=-1`;
/** Con su intervalo y, si tiene última cuota, hasta cuándo. */
const reglaDe = (o: Obligacion) => repeticion(o.dia) +
  (o.cada && o.cada > 1 ? `;INTERVAL=${o.cada}` : "") +
  (o.ultima ? `;UNTIL=${junta(fechaDe(o.ultima, o.dia))}` : "");

const junta = (f: string) => f.replaceAll("-", "");
const titulo = (o: Obligacion) => `Pagar ${o.nombre} ${pesos(o.monto)}`;

export const enlaceGoogle = (o: Obligacion, hoy: string) => {
  const desde = siguienteVence(o, hoy);
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({
    action: "TEMPLATE",
    text: titulo(o),
    dates: `${junta(desde)}/${junta(moverDias(desde, 1))}`,
    recur: `RRULE:${reglaDe(o)}`,
    details: `Márcalo en Al Peso cuando lo pagues. ${TABLERO}`,
  })}`;
};

const escapar = (t: string) => t.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, "\\n");
/** Las líneas largas de un .ics se parten con un espacio al comienzo. */
const plegar = (linea: string) => linea.match(/.{1,60}/gu)!.join("\r\n ");

export const archivoCalendario = (obligaciones: Obligacion[], hoy: string) => [
  "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//LuciRMe AI//Al Peso//ES", "CALSCALE:GREGORIAN",
  ...obligaciones.filter((o) => !terminada(o, hoy)).flatMap((o) => {
    const desde = siguienteVence(o, hoy);
    return [
      "BEGIN:VEVENT", `UID:${o.id}@al-peso.lucirme.com`, `DTSTAMP:${junta(hoy)}T120000Z`,
      `DTSTART;VALUE=DATE:${junta(desde)}`, `DTEND;VALUE=DATE:${junta(moverDias(desde, 1))}`, `RRULE:${reglaDe(o)}`,
      `SUMMARY:${escapar(titulo(o))}`, `DESCRIPTION:${escapar(`Márcalo en Al Peso cuando lo pagues. ${TABLERO}`)}`,
      // Un aviso el día anterior a las 9 de la mañana.
      "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${escapar(titulo(o))}`, "TRIGGER:-PT15H", "END:VALARM",
      "END:VEVENT",
    ];
  }),
  "END:VCALENDAR", "",
].map((l) => (l ? plegar(l) : l)).join("\r\n");
