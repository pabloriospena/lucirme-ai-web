// Metas y propósitos del año: las cuentas de avance, hitos, límites y recordatorios, y los cambios sobre lo guardado.
// Funciones puras con el día como texto AAAA-MM-DD, para que el servidor y el navegador digan lo mismo.
import {
  DIAS, FRECUENCIAS_ANTERIORES, HASTA, IDEAS, NIVELES, PLANES, SEMANAS, TODOS_LOS_DIAS, VECES, esTipo, tipoDe,
  type ClavePlan, type ClaveTipo,
} from "./catalogo.ts";

export interface Avance { id: string; cantidad: number; quien: string; dia: string; mio: boolean }
export interface DatosItem { tipo: ClaveTipo; titulo: string; meta: number; porSemana: number; dias: number[]; hora: string }
export interface Item extends DatosItem { id: string; compartida: boolean; mia: boolean; ideas: string[]; avances: Avance[] }
export interface PlanActivo {
  id: ClavePlan;
  /** El acceso viene de Premium Plus y dura mientras esté activo. */
  plus?: boolean;
  titular: boolean;
  /** Solo lo ve quien lo pagó o activó primero. */
  codigo: string | null;
  miembros: { nombre: string; yo: boolean }[];
  /** Personas sin cuenta del plan Familia, como un niño. */
  nombres: string[];
}
export interface Regalo { codigo: string; plan: ClavePlan }
export interface Estado {
  nombre: string; items: Item[]; plan: PlanActivo | null; regalos: Regalo[];
  /** Lo armado que ya está en la cuenta y todavía no se paga. */
  borradores?: DatosItem[];
}

export const estadoVacio = (): Estado => ({ nombre: "", items: [], plan: null, regalos: [] });

// ---------- días ----------
const ms = (dia: string) => Date.parse(`${dia}T12:00:00Z`);
const texto = (t: number) => new Date(t).toISOString().slice(0, 10);
export const esDia = (d: unknown): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(ms(d)) && texto(ms(d)) === d;
export const sumarDias = (dia: string, n: number) => texto(ms(dia) + n * 86_400_000);
/** 0 es domingo. */
export const diaSemana = (dia: string) => new Date(ms(dia)).getUTCDay();
export const lunes = (dia: string) => sumarDias(dia, -((diaSemana(dia) + 6) % 7));
export const diasEntre = (a: string, b: string) => Math.round((ms(b) - ms(a)) / 86_400_000);

export const planVigente = (hoy: string) => hoy <= HASTA;

// ---------- avance ----------
export const esProposito = (i: { tipo: ClaveTipo }) => tipoDe(i.tipo).clase === "proposito";
export const diasDe = (i: Item) => [...new Set(i.avances.map((a) => a.dia))];
export const diasDeSemana = (i: Item, hoy: string) => diasDe(i).filter((d) => lunes(d) === lunes(hoy)).length;
export const semanasCumplidas = (i: Item) => {
  const semanas: Record<string, number> = {};
  for (const d of diasDe(i)) semanas[lunes(d)] = (semanas[lunes(d)] ?? 0) + 1;
  return Object.values(semanas).filter((n) => n >= i.porSemana).length;
};
export const hechoHoy = (i: Item, hoy: string) => i.avances.some((a) => a.dia === hoy);
export const total = (i: Item) => Math.round(i.avances.reduce((t, a) => t + a.cantidad, 0) * 100) / 100;
export const razon = (i: Item, hoy: string) => Math.min(1, esProposito(i) ? diasDeSemana(i, hoy) / i.porSemana : total(i) / i.meta);
/** Las metas que se piensan por semana, como las horas de estudio. */
export const esSemanal = (i: { tipo: ClaveTipo }) => Boolean(tipoDe(i.tipo).semanal);
export const metaSemanal = (i: { meta: number }) => Math.round((i.meta / SEMANAS) * 100) / 100;
export const sumaSemana = (i: Item, hoy: string) => Math.round(i.avances.filter((a) => lunes(a.dia) === lunes(hoy)).reduce((t, a) => t + a.cantidad, 0) * 100) / 100;
/** Lo que muestra la barra: la semana en las metas semanales, el año en las demás. */
export const razonBarra = (i: Item, hoy: string) => (esSemanal(i) ? Math.min(1, sumaSemana(i, hoy) / (i.meta / SEMANAS)) : razon(i, hoy));
export const razonDelAno = (items: Item[], hoy: string) => (items.length ? items.reduce((t, i) => t + razon(i, hoy), 0) / items.length : 0);

// ---------- textos ----------
const nf = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 });
export const numero = (n: number) => nf.format(n);
export const unidad = (i: { tipo: ClaveTipo }, n: number) => tipoDe(i.tipo).unidad?.[n === 1 ? 0 : 1] ?? "";
export const cantidad = (i: { tipo: ClaveTipo }, n: number) => `${numero(n)} ${unidad(i, n)}`;
export const veces = (n: number) => (n === 7 ? "Todos los días" : n === 1 ? "1 vez por semana" : `${n} veces por semana`);
export const textoAvance = (i: Item, hoy: string) => (esProposito(i) ? `${diasDeSemana(i, hoy)} de ${i.porSemana} esta semana`
  : esSemanal(i) ? `${numero(sumaSemana(i, hoy))} de ${cantidad(i, metaSemanal(i))} esta semana`
    : `${numero(total(i))} de ${cantidad(i, i.meta)}`);
export const etapa = (i: Item, hoy: string) => {
  const r = razon(i, hoy);
  return r >= 1 ? "Cumplida" : r >= 0.75 ? "Tres cuartos" : r >= 0.5 ? "Mitad" : r >= 0.25 ? "Un cuarto" : "En camino";
};
export const ritmo = (i: { tipo: ClaveTipo; meta: number; porSemana: number }) => {
  if (esProposito(i)) return `Unos ${Math.round((i.porSemana * 52) / 12)} días al mes.`;
  if (esSemanal(i)) return `Más o menos ${cantidad(i, Math.max(1, Math.round(i.meta / 12)))} al mes.`;
  if (tipoDe(i.tipo).dinero) return `Son ${numero(Math.ceil(i.meta / 12 / 1000) * 1000)} pesos al mes.`;
  if (i.meta >= 52) return `Más o menos ${cantidad(i, Math.round(i.meta / 52))} por semana.`;
  if (i.meta >= 12) return `Más o menos ${cantidad(i, Math.round(i.meta / 12))} al mes.`;
  const cada = Math.round(12 / i.meta);
  return cada <= 1 ? `Más o menos ${cantidad(i, 1)} al mes.` : `Más o menos ${cantidad(i, 1)} cada ${cada} meses.`;
};
export const comoVa = (i: Item, hoy: string) => {
  if (esProposito(i)) {
    const faltan = i.porSemana - diasDeSemana(i, hoy);
    return faltan <= 0 ? "Semana completa." : faltan === 1 ? "Te falta 1 para completar la semana." : `Te faltan ${faltan} para completar la semana.`;
  }
  const r = razon(i, hoy);
  if (r >= 1) return "Meta cumplida.";
  if (esSemanal(i)) {
    const faltan = Math.round((metaSemanal(i) - sumaSemana(i, hoy)) * 10) / 10;
    return faltan <= 0 ? "Semana completa." : `${faltan === 1 ? "Te falta" : "Te faltan"} ${cantidad(i, faltan)} para completar la semana.`;
  }
  if (hoy < "2027-01-01") return total(i) > 0 ? "Vas adelantado. Enero todavía no empieza." : "Arranca el 1 de enero. Puedes empezar antes.";
  const esperado = Math.min(1, (diasEntre("2027-01-01", hoy) + 1) / 365);
  if (r >= esperado + 0.05) return "Vas adelante.";
  if (r >= esperado - 0.05) return "Vas al día.";
  return "Un paso pequeño hoy te acerca.";
};

/** Días seguidos con algún avance propio, con un día libre por semana. */
export const racha = (items: Item[], hoy: string) => {
  const dias = new Set(items.flatMap((i) => i.avances.filter((a) => a.mio).map((a) => a.dia)));
  if (!dias.size) return 0;
  let d = dias.has(hoy) ? hoy : sumarDias(hoy, -1);
  let cuenta = 0;
  let ultimoLibre = -99;
  for (let n = 0; n < 400; n++) {
    if (dias.has(d)) cuenta++;
    else if (n - ultimoLibre < 7) break;
    else ultimoLibre = n;
    d = sumarDias(d, -1);
  }
  return cuenta;
};

// ---------- hitos y niveles ----------
export interface Hito { clave: string; nombre: string; texto: string; gratis?: boolean; logrado: (i: Item, hoy: string) => boolean }
const HITOS_META: Hito[] = [
  { clave: "primero", nombre: "Primer paso", texto: "dio su primer paso", gratis: true, logrado: (i) => i.avances.length > 0 },
  { clave: "cuarto", nombre: "Un cuarto del camino", texto: "completó un cuarto de su meta", logrado: (i, h) => razon(i, h) >= 0.25 },
  { clave: "mitad", nombre: "Mitad del camino", texto: "llegó a la mitad de su meta", logrado: (i, h) => razon(i, h) >= 0.5 },
  { clave: "tres", nombre: "Tres cuartos", texto: "completó tres cuartos de su meta", logrado: (i, h) => razon(i, h) >= 0.75 },
  { clave: "meta", nombre: "Meta cumplida", texto: "cumplió su meta", logrado: (i, h) => razon(i, h) >= 1 },
];
const HITOS_PROPOSITO: Hito[] = [
  { clave: "primero", nombre: "Primer día", texto: "empezó su propósito", gratis: true, logrado: (i) => diasDe(i).length >= 1 },
  { clave: "semana", nombre: "Semana completa", texto: "completó su primera semana", logrado: (i) => semanasCumplidas(i) >= 1 },
  { clave: "siete", nombre: "Siete días", texto: "cumplió su propósito siete días", logrado: (i) => diasDe(i).length >= 7 },
  { clave: "treinta", nombre: "Treinta días", texto: "cumplió su propósito treinta días", logrado: (i) => diasDe(i).length >= 30 },
  { clave: "cien", nombre: "Cien días", texto: "cumplió su propósito cien días", logrado: (i) => diasDe(i).length >= 100 },
];
export const hitosDe = (i: { tipo: ClaveTipo }) => (esProposito(i) ? HITOS_PROPOSITO : HITOS_META);
export const logrados = (i: Item, hoy: string) => hitosDe(i).filter((h) => h.logrado(i, hoy));
export const diplomas = (items: Item[], hoy: string) => items.reduce((n, i) => n + logrados(i, hoy).length, 0);
export const nivel = (items: Item[]) => {
  const n = items.reduce((t, i) => t + i.avances.length, 0);
  const k = NIVELES.findLastIndex(([min]) => n >= min);
  return { n, nombre: NIVELES[k][1], sigue: NIVELES[k + 1] };
};
export const textoNivel = (items: Item[]) => {
  const l = nivel(items);
  if (!l.sigue) return `Nivel ${l.nombre}.`;
  const faltan = l.sigue[0] - l.n;
  return `Nivel ${l.nombre}. ${faltan} ${faltan === 1 ? "avance" : "avances"} para ${l.sigue[1]}.`;
};

// ---------- límites ----------
export const asientos = (plan: PlanActivo | null) => (plan ? PLANES[plan.id].asientos : 0);
/** Con plan no hay límite. Gratis es una meta y un propósito. */
export const puedeCrear = (estado: Pick<Estado, "items" | "plan">, clase: "meta" | "proposito") =>
  Boolean(estado.plan) || !estado.items.some((i) => i.mia && tipoDe(i.tipo).clase === clase);

// ---------- validación ----------
export const limpiar = (s: unknown, max: number) => (typeof s === "string" ? s.replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "");
/** Días del recordatorio sin repetir. Lo guardado con la frecuencia anterior se convierte. */
export const validarDias = (dias: unknown, frecuencia?: unknown): number[] => {
  const d = Array.isArray(dias) ? TODOS_LOS_DIAS.filter((n) => dias.includes(n)) : [];
  return d.length ? d : [...((typeof frecuencia === "string" && Object.hasOwn(FRECUENCIAS_ANTERIORES, frecuencia) && FRECUENCIAS_ANTERIORES[frecuencia]) || TODOS_LOS_DIAS)];
};
export const validarHora = (h: unknown): string => (typeof h === "string" && /^([01]\d|2[0-3])[0-5]\d00$/.test(h) ? h : "070000");
export const validarDatos = (x: any): DatosItem | null => {
  if (!x || !esTipo(x.tipo)) return null;
  const t = tipoDe(x.tipo);
  const titulo = limpiar(x.titulo, 40);
  const dias = validarDias(x.dias, x.freq);
  const hora = validarHora(x.hora);
  if (!titulo) return null;
  if (t.clase === "proposito") return VECES.includes(Number(x.porSemana)) ? { tipo: x.tipo, titulo, meta: 0, porSemana: Number(x.porSemana), dias, hora } : null;
  const meta = Number(x.meta);
  return Number.isFinite(meta) && meta > 0 && meta <= 1e12 ? { tipo: x.tipo, titulo, meta: Math.round(meta * 100) / 100, porSemana: 0, dias, hora } : null;
};
export const validarCantidad = (n: unknown) => {
  const v = Math.round(Number(n) * 100) / 100;
  return Number.isFinite(v) && v > 0 && v <= 1e12 ? v : 0;
};

// ---------- cambios sobre lo guardado en el navegador ----------
export type Accion =
  | { accion: "crear"; item: DatosItem; id?: string }
  | { accion: "editar"; id: string; meta?: number; porSemana?: number; dias?: number[]; hora?: string }
  | { accion: "borrar"; id: string }
  | { accion: "compartir"; id: string; compartida: boolean }
  | { accion: "avance"; id: string; cantidad: number; quien?: string; dia: string }
  | { accion: "desmarcar"; id: string; dia: string }
  | { accion: "quitar"; id: string; avanceId: string }
  | { accion: "nombre"; nombre: string };

/** Aplica un cambio sin tocar el original. Lo que no vale deja todo como estaba. */
export const operar = (estado: Estado, a: Accion, azar: () => string = () => Math.random().toString(36).slice(2, 10)): Estado => {
  if (a.accion === "nombre") return { ...estado, nombre: limpiar(a.nombre, 30) };
  if (a.accion === "crear") {
    const d = validarDatos(a.item);
    if (!d || !puedeCrear(estado, tipoDe(d.tipo).clase)) return estado;
    return { ...estado, items: [...estado.items, { ...d, id: a.id ?? azar(), compartida: false, mia: true, ideas: [], avances: [] }] };
  }
  if (a.accion === "borrar") return { ...estado, items: estado.items.filter((i) => !(i.id === a.id && i.mia)) };
  const cambiar = (f: (i: Item) => Item) => ({ ...estado, items: estado.items.map((i) => (i.id === a.id ? f(i) : i)) });
  if (a.accion === "editar") {
    return cambiar((i) => {
      const d = validarDatos({ ...i, meta: a.meta ?? i.meta, porSemana: a.porSemana ?? i.porSemana, dias: a.dias ?? i.dias, hora: a.hora ?? i.hora });
      return d ? { ...i, ...d } : i;
    });
  }
  if (a.accion === "compartir") return cambiar((i) => ({ ...i, compartida: a.compartida && asientos(estado.plan) > 1 }));
  if (a.accion === "avance") {
    const n = validarCantidad(a.cantidad);
    if (!n || !esDia(a.dia)) return estado;
    // Un propósito cuenta una vez por día.
    return cambiar((i) => (esProposito(i) && i.avances.some((v) => v.dia === a.dia)
      ? i
      : { ...i, avances: [...i.avances, { id: azar(), cantidad: esProposito(i) ? 1 : n, quien: limpiar(a.quien, 30), dia: a.dia, mio: true }] }));
  }
  if (a.accion === "desmarcar") return cambiar((i) => ({ ...i, avances: i.avances.filter((v) => v.dia !== a.dia) }));
  return cambiar((i) => ({ ...i, avances: i.avances.filter((v) => v.id !== a.avanceId) }));
};

// ---------- recordatorios de calendario ----------
/** Los días que se proponen según cuántas veces por semana. */
export const diasPropuestos = (porSemana: number): number[] =>
  porSemana === 1 ? [0] : porSemana === 2 ? [2, 4] : porSemana === 3 ? [1, 3, 5] : porSemana === 5 ? [1, 2, 3, 4, 5] : [...TODOS_LOS_DIAS];
export const textoDias = (dias: number[]) => {
  const d = validarDias(dias).join();
  if (d === TODOS_LOS_DIAS.join()) return "Todos los días";
  if (d === "1,2,3,4,5") return "Lunes a viernes";
  if (d === "0,6") return "Fines de semana";
  const nombres = DIAS.filter(([n]) => dias.includes(n)).map(([, , nombre]) => nombre);
  return `Cada ${nombres.length > 1 ? `${nombres.slice(0, -1).join(", ")} y ${nombres.at(-1)}` : nombres[0]}`;
};
const RRULE_DIAS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
const primerDia = (dias: number[], hoy: string) => {
  let d = hoy < "2027-01-01" ? "2027-01-01" : sumarDias(hoy, 1);
  // El 1 de enero de 2027 es viernes: el primer aviso cae en un día de la regla.
  while (!dias.includes(diaSemana(d))) d = sumarDias(d, 1);
  return d;
};
const evento = (i: Item, hoy: string) => {
  const dias = validarDias(i.dias);
  const hora = validarHora(i.hora);
  const dia = primerDia(dias, hoy);
  // Quince minutos después, aunque pase de medianoche.
  const fin = new Date(Date.parse(`${dia}T${hora.slice(0, 2)}:${hora.slice(2, 4)}:00Z`) + 15 * 60_000).toISOString().replace(/[-:]/g, "").slice(0, 15);
  return {
    inicio: `${dia.replaceAll("-", "")}T${hora}`, fin,
    regla: `${dias.length === 7 ? "FREQ=DAILY" : `FREQ=WEEKLY;BYDAY=${DIAS.filter(([n]) => dias.includes(n)).map(([n]) => RRULE_DIAS[n]).join()}`};UNTIL=${HASTA.replaceAll("-", "")}T235959`,
    titulo: `Mi año. ${i.titulo}`,
    cuerpo: `${esProposito(i) ? "Marca tu propósito de hoy." : "Anota tu avance."} ${ritmo(i)} https://lucirme.com/metas/mi-ano`,
  };
};
export const urlGoogleCalendar = (i: Item, hoy: string) => {
  const e = evento(i, hoy);
  const u = new URL("https://calendar.google.com/calendar/render");
  u.search = new URLSearchParams({ action: "TEMPLATE", text: e.titulo, dates: `${e.inicio}/${e.fin}`, details: e.cuerpo, recur: `RRULE:${e.regla}` }).toString();
  return u.href;
};
/** Un solo archivo con el recordatorio de cada uno. */
export const archivoCalendario = (items: Item | Item[], hoy: string, ahora = new Date()) => {
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  const eventos = [items].flat().flatMap((i) => {
    const e = evento(i, hoy);
    return ["BEGIN:VEVENT", `UID:${i.id}@metas.lucirme.com`, `DTSTAMP:${ahora.toISOString().replace(/[-:]|\.\d{3}/g, "")}`,
      `DTSTART:${e.inicio}`, "DURATION:PT15M", `RRULE:${e.regla}`, `SUMMARY:${esc(e.titulo)}`, `DESCRIPTION:${esc(e.cuerpo)}`,
      "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(e.titulo)}`, "TRIGGER:PT0M", "END:VALARM", "END:VEVENT"];
  });
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//LuciRMe AI//Metas y propositos//ES", ...eventos, "END:VCALENDAR", ""].join("\r\n");
};

/** La idea de hoy: las que la IA dejó escritas al crear, o las fijas. */
export const ideaDe = (i: Item, hoy: string, salto = 0) => {
  const lista = i.ideas.length ? i.ideas : IDEAS[i.tipo];
  return lista[(salto + Number(hoy.slice(8, 10))) % lista.length];
};
