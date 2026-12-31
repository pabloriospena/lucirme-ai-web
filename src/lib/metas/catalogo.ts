// Metas y propósitos del año: tipos, ideas fijas, planes e hitos. Sin dependencias, lo usan el servidor y el navegador.
// Precios en pesos (Wompi) y en dólares (Polar, desde otros países), aprobados por Pablo el 26 dic 2026. Los regalos
// solo se venden en pesos.

export interface Tipo {
  clase: "meta" | "proposito";
  nombre: string;
  detalle: string;
  color: string;
  /** Pregunta de la cantidad, solo en metas. */
  pregunta?: string;
  unidad?: [string, string];
  dinero?: boolean;
  /** Atajos de cantidad: etiqueta y número. */
  opciones?: [string, number][];
  rapidos?: number[];
  /** La persona la piensa por semana. Se guarda como el total del año, que son 52 semanas. */
  semanal?: boolean;
  /** Veces por semana que se proponen, solo en propósitos. */
  semana?: number;
}

export const SEMANAS = 52;

const meta = (nombre: string, detalle: string, color: string, pregunta: string, unidad: [string, string], opciones: number[], rapidos: number[], dinero = false): Tipo => ({
  clase: "meta", nombre, detalle, color, pregunta, unidad, rapidos, dinero,
  opciones: [["Suave", opciones[0]], ["Firme", opciones[1]], ["Grande", opciones[2]]],
});
/** Una meta que se pregunta y se muestra por semana, con los atajos en veces u horas a la semana. */
const porSemana = (nombre: string, detalle: string, color: string, pregunta: string, unidad: [string, string], opciones: number[], rapidos: number[]): Tipo => ({
  ...meta(nombre, detalle, color, pregunta, unidad, opciones.map((n) => n * SEMANAS), rapidos), semanal: true,
});
const proposito = (nombre: string, detalle: string, color: string, semana: number): Tipo => ({ clase: "proposito", nombre, detalle, color, semana });

export const TIPOS = {
  ahorro: meta("Ahorrar", "Un viaje, un colchón, salir de una deuda", "#B45309", "¿Cuánto quieres ahorrar?", ["peso", "pesos"], [1_200_000, 3_600_000, 12_000_000], [10_000, 50_000, 200_000], true),
  ejercicio: porSemana("Moverme más", "Caminar, gimnasio, bici", "#C2410C", "¿Cuántas veces a la semana?", ["vez", "veces"], [2, 3, 5], [1, 2, 3]),
  leer: meta("Leer más", "Libros terminados", "#1D4ED8", "¿Cuántos libros?", ["libro", "libros"], [6, 12, 24], [1, 2]),
  idioma: porSemana("Aprender un idioma", "Horas de estudio", "#0F766E", "¿Cuántas horas a la semana?", ["hora", "horas"], [1, 2, 4], [0.5, 1, 2]),
  propia: meta("Otra meta", "La escribes tú", "#7C3AED", "¿Cuántas veces quieres lograrlo?", ["vez", "veces"], [12, 52, 150], [1, 2, 5]),
  familia: proposito("Tiempo con mi familia", "Sin pantallas, de verdad presente", "#BE123C", 3),
  llamar: proposito("Llamar a quienes quiero", "Que no pasen meses", "#A21CAF", 2),
  dormir: proposito("Dormir a tiempo", "Acostarme a la hora que dije", "#4338CA", 5),
  celular: proposito("Menos celular en la noche", "La última hora, sin pantalla", "#0369A1", 5),
  gratitud: proposito("Agradecer algo cada día", "Una cosa buena, por pequeña que sea", "#B45309", 7),
  rato: proposito("Un rato para mí", "Lo que me recarga", "#15803D", 3),
  mio: proposito("Otro propósito", "Lo escribes tú", "#7C3AED", 3),
} satisfies Record<string, Tipo>;

export type ClaveTipo = keyof typeof TIPOS;
export const esTipo = (t: unknown): t is ClaveTipo => typeof t === "string" && Object.hasOwn(TIPOS, t);
export const tipoDe = (t: ClaveTipo): Tipo => TIPOS[t];
/** Los que la persona nombra con sus palabras. */
export const PROPIOS: ClaveTipo[] = ["propia", "mio"];

export const IDEAS: Record<ClaveTipo, string[]> = {
  ahorro: ["Hoy guarda algo, aunque sean 5.000.", "Antes de comprar algo que no planeabas, espera una noche.", "Pasa a tu ahorro lo que no gastaste en domicilios.", "Revisa una suscripción que ya no usas.", "Separa tu ahorro apenas te paguen."],
  ejercicio: ["Empieza con 10 minutos de caminata.", "Deja la ropa lista desde esta noche.", "Sube por las escaleras una vez hoy.", "Cinco sentadillas antes del baño también cuentan.", "Pon una canción y muévete hasta que termine."],
  leer: ["Lee dos páginas antes de dormir.", "Deja el libro encima de la almohada.", "Cambia diez minutos de pantalla por diez de lectura.", "Si un libro te aburre, suéltalo y toma otro.", "Lleva el libro contigo mientras esperas."],
  idioma: ["Repasa cinco palabras con el café.", "Pon tu celular en el idioma que estudias durante una hora.", "Escucha una canción y anota una frase.", "Di en voz alta qué vas a hacer hoy en ese idioma.", "Mira cinco minutos de un video en ese idioma."],
  propia: ["Haz hoy la versión más pequeña de tu meta.", "Aparta quince minutos en tu agenda.", "Cuéntale a alguien lo que quieres lograr.", "Prepara desde hoy lo que necesitas mañana."],
  familia: ["Propón una comida sin celulares.", "Pregunta qué fue lo mejor de su día.", "Salgan a dar una vuelta a la manzana.", "Cocinen algo juntos, aunque sea sencillo."],
  llamar: ["Llama a la primera persona en la que pienses.", "Manda un audio corto a alguien que no ves hace rato.", "Anota un cumpleaños que no quieres olvidar."],
  dormir: ["Pon una alarma para irte a la cama.", "Baja las luces media hora antes.", "Deja listo lo de mañana y suelta el día."],
  celular: ["Carga el celular fuera del cuarto.", "Cambia la última revisada por dos páginas.", "Activa el modo descanso desde ya."],
  gratitud: ["Piensa en alguien que te ayudó esta semana.", "Escribe una cosa que salió bien hoy.", "Dile gracias a alguien, con nombre."],
  rato: ["Aparta veinte minutos solo para ti.", "Vuelve a algo que disfrutabas y dejaste.", "Sal a tomar aire sin mirar la hora."],
  mio: ["Haz hoy la versión más pequeña de tu propósito.", "Cuéntale a alguien lo que te propusiste.", "Piensa qué te lo pone fácil y déjalo a la mano."],
};

/** Acceso de todos los planes. */
export const HASTA = "2027-12-31";
export const HASTA_TEXTO = "el 31 de diciembre de 2027";

export const PLANES = {
  personal: { nombre: "Personal", centavos: 2_990_000, usd: 9, asientos: 1, linea: "Para ti. Metas y propósitos sin límite, con todos tus diplomas." },
  pareja: { nombre: "Pareja", centavos: 4_490_000, usd: 14, asientos: 2, linea: "Dos cuentas y metas que llenan entre los dos." },
  familia: { nombre: "Familia", centavos: 6_990_000, usd: 19, asientos: 5, linea: "Hasta cinco personas, con metas y propósitos de la casa." },
} as const;
export type ClavePlan = keyof typeof PLANES;

// Propuesta del 27 dic 2026, cifras sin confirmar por Pablo. Solo el plan Personal se paga con puntos.
export const PUNTOS_INVITADO_PAGA = 250;
export const CON_PUNTOS = { mitad: 450, completo: 900, centavosMitad: 1_495_000 } as const;
/** El nombre en la tabla canjes de los puntos de un pago a medias. `sello` es el final de la referencia. */
export const slugMitad = (usuarioId: string, sello: string) => `metas-mitad-${usuarioId}-${sello}`;
/** Al aprobarse el pago cambia a este nombre, para que no se vuelvan a devolver. */
export const slugMitadPagada = (usuarioId: string, sello: string) => `metas-pagado-${usuarioId}-${sello}`;
/** El enlace de un pago a medias vence en una hora. */
export const VENCE_MITAD_MS = 60 * 60 * 1000;
export const esPlan = (p: unknown): p is ClavePlan => typeof p === "string" && Object.hasOwn(PLANES, p);
export const precio = (p: ClavePlan) => `${(PLANES[p].centavos / 100).toLocaleString("es-CO")} COP`;
export const precioUsd = (p: ClavePlan) => `${PLANES[p].usd} USD`;

/** Código que se le manda a quien comparte su plan y etiqueta a LuciRMe AI (Pablo, 29 dic 2026). Da el 50% del plan
 *  Personal para uno mismo, solo en pesos, hasta el jueves 31 a medianoche de Bogotá. */
export const DESCUENTO = { codigo: "METAS50", centavos: 1_495_000, hasta: "2026-12-31T23:59:59-05:00" } as const;
export const esCodigoDescuento = (c: unknown) => String(c ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "") === DESCUENTO.codigo;
export const hayDescuento = (ahora = Date.now()) => ahora <= Date.parse(DESCUENTO.hasta);
export const precioDescuento = `${(DESCUENTO.centavos / 100).toLocaleString("es-CO")} COP`;

/** Para las primeras personas que siguen, comparten su tarjeta y etiquetan: Personal gratis, Pareja y Familia a mitad de
 *  precio en pesos. Reemplaza la invitación del 50%. */
export const REGALO = { cupos: 100, hasta: "2027-01-05T23:59:59-05:00", hastaTexto: "el martes 5 de enero" } as const;
export const hayRegalo = (ahora = Date.now()) => ahora <= Date.parse(REGALO.hasta);
export const INSTAGRAM = "https://www.instagram.com/lucirmeai/";
/** Lo que se cobra con un código: METAS50 en Personal, y la mitad en Pareja y Familia con el código de compartir. */
export const centavosConCodigo = (plan: ClavePlan) => (plan === "personal" ? DESCUENTO.centavos : PLANES[plan].centavos / 2);

/** Cuántos días faltan para el 1 de enero de 2027, en una frase. `hoy` es la fecha como AAAA-MM-DD. */
export const faltaPara2027 = (hoy: string) => {
  const n = Math.round((Date.parse("2027-01-01") - Date.parse(hoy)) / 86_400_000);
  return n > 1 ? `Quedan ${n} días para empezar 2027.` : n === 1 ? "Mañana empieza 2027." : "";
};

/** Los días de un recordatorio, de lunes a domingo. 0 es domingo. */
export const DIAS: [number, string, string][] = [[1, "L", "lunes"], [2, "M", "martes"], [3, "M", "miércoles"], [4, "J", "jueves"], [5, "V", "viernes"], [6, "S", "sábado"], [0, "D", "domingo"]];
export const TODOS_LOS_DIAS = [0, 1, 2, 3, 4, 5, 6];
export const ATAJOS_DIAS: [string, number[]][] = [["Todos los días", TODOS_LOS_DIAS], ["Lunes a viernes", [1, 2, 3, 4, 5]], ["Fin de semana", [0, 6]]];
/** Lo guardado antes de poder elegir los días. */
export const FRECUENCIAS_ANTERIORES: Record<string, number[]> = { diario: TODOS_LOS_DIAS, tres: [1, 3, 5], semana: [0] };
export const HORAS: [string, string][] = [["070000", "7 a. m."], ["123000", "12 y media"], ["200000", "8 p. m."]];
export const VECES = [1, 2, 3, 5, 7];
export const NIVELES: [number, string][] = [[0, "Inicio"], [5, "En marcha"], [25, "Constante"], [75, "Imparable"]];
