// Arriendo al Día: con lo que se leyó de un contrato de vivienda, calcula fechas, puntos para revisar, carta y calendario.
// Las fechas y los topes se calculan aquí, no los hace la IA. Reglas tomadas de la Ley 820 de 2003 (artículos 16, 18,
// 20, 22, 23 y 24). Sin revisión de un abogado. Solo vivienda urbana: local y oficina se rigen por otras normas.
// Todo se calcula al mostrar, con la fecha de hoy, así que las fechas avanzan solas cada año.

/** Variación anual del IPC certificada por el DANE. Agregar 2026 cuando se publique, en enero de 2027. */
export const IPC: Record<number, number> = { 2023: 9.28, 2024: 5.2, 2025: 5.1 };
const PREAVISO_LEY = 3;

export interface Cita { texto: string; pagina: number | null }
export interface Contrato {
  arrendadores: string[];
  arrendatarios: string[];
  direccion: string;
  ciudad: string;
  inicio: string | null;
  meses: number | null;
  canon: number | null;
  /** Lo que la persona corrige: canon que se paga hoy y desde cuándo rige. */
  canonHoy: number | null;
  canonDesde: string | null;
  diaPago: string;
  administracion: { estado: "incluida" | "aparte" | "no_indica"; valor: number | null };
  reajuste: { tipo: "ipc" | "ipc_mas" | "porcentaje" | "otro" | "no_indica"; porcentaje: number | null; cita: Cita | null };
  preaviso: { meses: number | null; cita: Cita | null };
  deposito: { pide: boolean; cita: Cita | null };
  notificacion: { texto: string; cita: Cita | null };
  clausulas: { titulo: string; texto: string; cita: Cita | null }[];
  avisos: string[];
}

// ---------- Fechas (AAAA-MM-DD, sin horas) ----------
const FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;
const iso = (d: Date) => d.toISOString().slice(0, 10);

export const fechaValida = (v: unknown): string | null => {
  const m = typeof v === "string" ? FECHA.exec(v.trim()) : null;
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return +m[1] >= 1990 && +m[1] <= 2100 && iso(d) === m[0] ? m[0] : null;
};

/** Suma meses. Si el día no existe en el mes de llegada, queda el último día de ese mes. */
export const sumarMeses = (fecha: string, meses: number) => {
  const [a, m, d] = fecha.split("-").map(Number);
  const ultimo = new Date(Date.UTC(a, m - 1 + meses + 1, 0)).getUTCDate();
  return iso(new Date(Date.UTC(a, m - 1 + meses, Math.min(d, ultimo))));
};
export const sumarDias = (fecha: string, dias: number) => iso(new Date(Date.parse(`${fecha}T00:00:00Z`) + dias * 86_400_000));
export const hoyBogota = (ahora = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(ahora);
export const diasEntre = (desde: string, hasta: string) => Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86_400_000);

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export const fechaLarga = (f: string) => {
  const [a, m, d] = f.split("-").map(Number);
  return `${d} de ${MESES[m - 1]} de ${a}`;
};
export const pesos = (n: number) => `$ ${Math.round(n).toLocaleString("es-CO", { useGrouping: "always" })}`;
export const porciento = (n: number) => `${n.toLocaleString("es-CO", { maximumFractionDigits: 2 })} %`;

/** Último día del periodo número k (0 es el término inicial). Cada prórroga dura lo mismo que el término inicial. */
const finDe = (inicio: string, meses: number, k: number) => {
  const aniversario = sumarMeses(inicio, meses * (k + 1));
  return aniversario.slice(8) === inicio.slice(8) ? sumarDias(aniversario, -1) : aniversario;
};

export interface Fechas {
  /** Fin del periodo en curso. */
  vence: string;
  prorroga: number;
  mesesPreaviso: number;
  /** Fecha límite para avisar antes de `vence`. */
  limite: string;
  limitePasado: boolean;
  /** El vencimiento para el que todavía se puede avisar y su fecha límite. */
  proximoVence: string;
  proximoLimite: string;
  cuatroAnios: boolean;
  reajuste: {
    fecha: string;
    anioIpc: number;
    /** null mientras el DANE no publique ese año. */
    tope: number | null;
    aplica: number | null;
    base: number | null;
    nuevo: number | null;
  };
}

export const calcular = (c: Contrato, hoy = hoyBogota()): Fechas | null => {
  if (!c.inicio || !c.meses) return null;
  let k = 0;
  while (finDe(c.inicio, c.meses, k) < hoy && k < 600) k++;
  const vence = finDe(c.inicio, c.meses, k);
  const mesesPreaviso = Math.max(PREAVISO_LEY, c.preaviso.meses ?? 0);
  const limite = sumarMeses(vence, -mesesPreaviso);
  const limitePasado = limite < hoy;
  let j = k;
  while (sumarMeses(finDe(c.inicio, c.meses, j), -mesesPreaviso) < hoy && j < 600) j++;
  const proximoVence = finDe(c.inicio, c.meses, j);

  const desde = c.canonDesde ?? c.inicio;
  let n = 1;
  while (sumarMeses(desde, 12 * n) < hoy && n < 100) n++;
  const fecha = sumarMeses(desde, 12 * n);
  const anioIpc = Number(fecha.slice(0, 4)) - 1;
  const tope = IPC[anioIpc] ?? null;
  const pactado = c.reajuste.tipo === "porcentaje" ? c.reajuste.porcentaje : null;
  const aplica = tope === null ? null : pactado !== null ? Math.min(pactado, tope) : tope;
  const base = c.canonHoy ?? c.canon;

  return {
    vence, prorroga: k, mesesPreaviso, limite, limitePasado, proximoVence,
    proximoLimite: sumarMeses(proximoVence, -mesesPreaviso),
    cuatroAnios: sumarMeses(c.inicio, 48) <= sumarDias(proximoVence, 1),
    reajuste: { fecha, anioIpc, tope, aplica, base, nuevo: aplica === null || base === null ? null : Math.floor(base * (1 + aplica / 100)) },
  };
};

export interface Punto { titulo: string; texto: string; cita: Cita | null }

/** Lo que conviene revisar del contrato, según la Ley 820. */
export const puntosARevisar = (c: Contrato): Punto[] => {
  const p: Punto[] = [];
  if (c.deposito.pide) p.push({ titulo: "Pide depósito o garantía en dinero", texto: "El artículo 16 de la Ley 820 no permite exigir depósitos en dinero ni otras cauciones reales en arriendo de vivienda. Revísalo antes de cobrarlo o retenerlo.", cita: c.deposito.cita });
  const ultimoIpc = IPC[Math.max(...Object.keys(IPC).map(Number))];
  const { tipo, porcentaje } = c.reajuste;
  if (tipo === "ipc_mas" || (tipo === "porcentaje" && porcentaje !== null && porcentaje > ultimoIpc)) {
    p.push({ titulo: "El reajuste escrito puede pasar el tope", texto: "En vivienda el canon sube máximo lo que subió el IPC el año anterior (artículo 20), aunque el contrato diga más.", cita: c.reajuste.cita });
  }
  if (tipo === "no_indica") p.push({ titulo: "No dice cómo sube el canon", texto: "Aun así puedes reajustarlo cada 12 meses hasta el IPC del año anterior, si avisas el valor y desde cuándo rige (artículo 20).", cita: null });
  const m = c.preaviso.meses;
  if (m !== null && m < PREAVISO_LEY) p.push({ titulo: `Habla de ${m} ${m === 1 ? "mes" : "meses"} de preaviso`, texto: "La ley pide avisar con al menos 3 meses (artículos 22 y 24). Las fechas están calculadas con 3.", cita: c.preaviso.cita });
  if (m !== null && m > PREAVISO_LEY) p.push({ titulo: `Pide ${m} meses de preaviso`, texto: "Es más que el mínimo de 3 meses de la ley. Las fechas están calculadas con lo que dice tu contrato.", cita: c.preaviso.cita });
  if (!c.notificacion.texto) p.push({ titulo: "No dice cómo se notifican", texto: "Envía los avisos de reajuste y de no prórroga por servicio postal autorizado (correo certificado) y guarda la constancia.", cita: null });
  return p;
};

/** Cómo terminar, con los valores sobre el canon de hoy. */
export const salidas = (c: Contrato, f: Fechas) => {
  const canon = c.canonHoy ?? c.canon;
  const veces = (n: number) => (canon === null ? `${String(n).replace(".", ",")} meses de canon` : pesos(canon * n));
  return [
    {
      titulo: "Al vencimiento, con una causa de la ley",
      texto: `Aviso escrito por correo certificado al menos 3 meses antes, porque vas a vivir allí mínimo un año, vas a demoler o hacer obras, o debes entregarlo por una venta. Se acompaña de una caución de 6 meses de canon (${veces(6)}).`,
    },
    f.cuatroAnios
      ? { titulo: "Al vencimiento, sin dar una causa", texto: `Tu contrato ya cumple 4 años en ese vencimiento. Aviso al menos 3 meses antes e indemnización de 1,5 meses de canon (${veces(1.5)}).` }
      : { titulo: "Al vencimiento, sin dar una causa", texto: "Solo se puede cuando el contrato lleva 4 años o más. En el próximo vencimiento todavía no los cumple." },
    {
      titulo: "Durante una prórroga",
      texto: `Aviso al menos 3 meses antes e indemnización de 3 meses de canon (${veces(3)}), consignada como dice el artículo 23.`,
    },
    {
      titulo: "Si quien se quiere ir es el arrendatario",
      texto: "Al vencimiento le basta avisar por correo certificado 3 meses antes, sin indemnización.",
    },
  ];
};

const lista = (n: string[], vacio: string) => (n.length ? n.join(" y ") : vacio);

export const cartaReajuste = (c: Contrato, f: Fechas, hoy = hoyBogota()) => {
  const r = f.reajuste;
  const cifra = r.aplica === null ? "____ %" : porciento(r.aplica);
  const de = r.base === null ? "$ ____" : pesos(r.base);
  const a = r.nuevo === null ? "$ ____" : pesos(r.nuevo);
  return [
    `${c.ciudad || "____"}, ${fechaLarga(hoy)}`,
    `Para: ${lista(c.arrendatarios, "____")}\n${c.direccion || "____"}`,
    "Asunto: reajuste del canon de arrendamiento",
    `Le informo que, para el arrendamiento de la vivienda ubicada en ${c.direccion || "____"}, a partir del ${fechaLarga(r.fecha)} el canon mensual pasa de ${de} a ${a}. El reajuste es del ${cifra} y no supera la variación del IPC de ${r.anioIpc} certificada por el DANE, como lo establece el artículo 20 de la Ley 820 de 2003.`,
    "Cordialmente,",
    lista(c.arrendadores, "____"),
  ];
};

export const eventos = (c: Contrato, f: Fechas, hoy = hoyBogota()) => {
  const sitio = c.direccion ? ` (${c.direccion})` : "";
  return [
    { fecha: sumarDias(f.proximoLimite, -30), titulo: "Decide si el arriendo sigue" },
    { fecha: sumarDias(f.proximoLimite, -10), titulo: "Si no va a seguir, envía el aviso certificado" },
    { fecha: f.proximoLimite, titulo: "Último día para avisar que no se prorroga" },
    { fecha: sumarDias(f.reajuste.fecha, -20), titulo: "Envía la carta de reajuste" },
    { fecha: f.reajuste.fecha, titulo: "Empieza el canon reajustado" },
    { fecha: f.vence, titulo: "Termina el periodo del contrato" },
  ]
    .filter((e) => e.fecha >= hoy)
    .sort((x, y) => x.fecha.localeCompare(y.fecha))
    .map((e) => ({ ...e, titulo: `Arriendo: ${e.titulo}${sitio}` }));
};

const escaparIcs = (t: string) => t.replace(/\\/g, "\\\\").replace(/[;,]/g, (s) => `\\${s}`).replace(/\r?\n/g, "\\n");
/** Las líneas de un .ics van de máximo 75 octetos. */
const partir = (linea: string) => {
  let salida = "", actual = "";
  for (const letra of linea) {
    if (Buffer.byteLength(actual + letra) > 73) { salida += `${actual}\r\n `; actual = ""; }
    actual += letra;
  }
  return salida + actual;
};

export const calendario = (c: Contrato, f: Fechas, hoy = hoyBogota()) =>
  [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//LuciRMe AI//Arriendo al Dia//ES", "CALSCALE:GREGORIAN",
    ...eventos(c, f, hoy).flatMap((e, i) => [
      "BEGIN:VEVENT",
      `UID:arriendo-${e.fecha}-${i}@lucirme.com`,
      `DTSTAMP:${hoy.replaceAll("-", "")}T000000Z`,
      `DTSTART;VALUE=DATE:${e.fecha.replaceAll("-", "")}`,
      `DTEND;VALUE=DATE:${sumarDias(e.fecha, 1).replaceAll("-", "")}`,
      `SUMMARY:${escaparIcs(e.titulo)}`,
      "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Recordatorio", "TRIGGER:PT9H", "END:VALARM",
      "END:VEVENT",
    ]),
    "END:VCALENDAR", "",
  ].map(partir).join("\r\n");

export interface VistaParcial {
  arrendadores: string[];
  arrendatarios: string[];
  direccion: string;
  canon: number | null;
  inicio: string | null;
  meses: number | null;
  vence: string | null;
  puntos: number;
  primerPunto: string | null;
}

/** Lo que se ve antes de pagar. No lleva fechas límite, reajuste, explicaciones ni carta. */
export const vistaParcial = (c: Contrato, hoy = hoyBogota()): VistaParcial => {
  const puntos = [...puntosARevisar(c), ...c.clausulas];
  return {
    arrendadores: c.arrendadores, arrendatarios: c.arrendatarios, direccion: c.direccion, canon: c.canonHoy ?? c.canon,
    inicio: c.inicio, meses: c.meses, vence: calcular(c, hoy)?.vence ?? null,
    puntos: puntos.length, primerPunto: puntos[0]?.titulo ?? null,
  };
};

/** El mensaje corto para WhatsApp o correo. Sin nombres de las partes: solo la vivienda y las fechas. */
export const resumenFechas = (c: Contrato, f: Fechas) => [
  `Arriendo${c.direccion ? ` de ${c.direccion}` : ""}`,
  `Fecha límite para avisar que no sigue: ${fechaLarga(f.proximoLimite)} (para que no se prorrogue después del ${fechaLarga(f.proximoVence)}).`,
  `Próximo reajuste del canon: ${fechaLarga(f.reajuste.fecha)}${f.reajuste.aplica !== null
    ? `, hasta ${porciento(f.reajuste.aplica)}${f.reajuste.nuevo !== null ? ` (de ${pesos(f.reajuste.base!)} a ${pesos(f.reajuste.nuevo)})` : ""}`
    : `. El tope es el IPC de ${f.reajuste.anioIpc}, que se publica en enero de ${f.reajuste.anioIpc + 1}`}.`,
].join("\n");

// ---------- Lo que la IA devuelve y lo que la persona corrige ----------
const texto = (v: unknown, max = 160) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const limpio = (v: unknown, max = 160) => {
  const t = texto(v, max);
  return /^no[_ ]indica$/i.test(t) || t.toLowerCase() === "null" ? "" : sinDatos(t);
};
export const numero = (v: unknown, max = 1e11) => {
  if (typeof v === "string") {
    const s = v.replace(/COP|[$\s\u00a0%]/gi, "");
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) v = Number(s.replace(/\./g, "").replace(",", "."));
    else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) v = Number(s.replace(/,/g, ""));
    else if (/^\d+([.,]\d+)?$/.test(s)) v = Number(s.replace(",", "."));
  }
  return typeof v === "number" && Number.isFinite(v) && v > 0 && v <= max ? v : null;
};
const meses = (v: unknown) => {
  const n = numero(v, 600);
  return n !== null && Number.isInteger(n) ? n : null;
};

/** Quita cédulas, NIT, cuentas, teléfonos, matrículas y correos. Se usa antes de mandar el texto a la IA y al guardar. */
export const sinDatos = (t: string) =>
  t
    .replace(/[^\s@<>()]+@[^\s@<>()]+\.[a-z]{2,}/gi, "[correo]")
    .replace(
      /((?:\bc\.\s?c\.|\bcc\b|\bc\.\s?e\.|c[eé]dula|\bnit\b|\bn\.i\.t\.?|pasaporte|cuenta (?:de )?(?:ahorros?|corriente)|celular|tel[eé]fono|\bcel\.|whatsapp|matr[ií]cula)[^0-9$\n]{0,45})(\d[\d.\- ]{4,}\d)/gi,
      "$1[dato oculto]",
    )
    .replace(/\b3\d{2}[ -]?\d{3}[ -]?\d{4}\b/g, "[dato oculto]");

export const plano = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");

/** `paginas` es el texto de cada página, o vacío si son fotos o escaneados, donde las citas no se pueden comprobar. */
const cita = (v: any, paginas: string[]): Cita | null => {
  const t = limpio(v?.cita, 300);
  if (t.length < 8) return null;
  const sugerida = meses(v?.pagina);
  if (!paginas.join("").trim()) return { texto: t, pagina: sugerida };
  const buscada = plano(t);
  const orden = [...paginas.keys()].sort((x, y) => Number(y + 1 === sugerida) - Number(x + 1 === sugerida));
  const i = orden.find((k) => plano(paginas[k]).includes(buscada));
  return i === undefined ? null : { texto: t, pagina: i + 1 };
};

const nombres = (v: unknown) => (Array.isArray(v) ? v.map((n) => limpio(n, 80)).filter(Boolean).slice(0, 4) : []);

export const normalizarContrato = (r: any, paginas: string[]): Contrato => {
  const tipos = ["ipc", "ipc_mas", "porcentaje", "otro", "no_indica"] as const;
  const tipo = tipos.find((t) => t === r?.reajuste?.tipo) ?? "no_indica";
  const canon = numero(r?.canon);
  const avisos: string[] = [];
  const escrito = paginas.join("\n").replace(/(?<=\d)[.,' \u00a0](?=\d{3}(?!\d))/g, "");
  if (canon !== null && escrito.trim() && !escrito.includes(String(Math.trunc(canon)))) avisos.push("Compara el canon con tu contrato. No lo encontramos escrito en números.");
  const admin = ["incluida", "aparte"].find((e) => e === r?.administracion?.estado) as "incluida" | "aparte" | undefined;
  return {
    arrendadores: nombres(r?.arrendadores),
    arrendatarios: nombres(r?.arrendatarios),
    direccion: limpio(r?.inmueble?.direccion, 140),
    ciudad: limpio(r?.inmueble?.ciudad, 60),
    inicio: fechaValida(r?.fecha_inicio),
    meses: meses(r?.duracion_meses),
    canon,
    canonHoy: null,
    canonDesde: null,
    diaPago: limpio(r?.dia_pago, 120),
    administracion: { estado: admin ?? "no_indica", valor: numero(r?.administracion?.valor) },
    reajuste: { tipo, porcentaje: numero(r?.reajuste?.porcentaje, 100), cita: cita(r?.reajuste, paginas) },
    preaviso: { meses: meses(r?.preaviso?.meses), cita: cita(r?.preaviso, paginas) },
    deposito: { pide: r?.deposito?.pide === true, cita: cita(r?.deposito, paginas) },
    notificacion: { texto: limpio(r?.notificacion?.texto, 120), cita: cita(r?.notificacion, paginas) },
    clausulas: (Array.isArray(r?.clausulas) ? r.clausulas : [])
      .map((x: any) => ({ titulo: limpio(x?.titulo, 90), texto: limpio(x?.texto, 280), cita: cita(x, paginas) }))
      // Sin cita comprobada no se muestra.
      .filter((x: any) => x.titulo && x.texto && x.cita)
      .slice(0, 4),
    avisos,
  };
};

/** Lo que la persona escribe para completar o corregir. Un campo vacío deja lo que ya había. */
export const corregir = (c: Contrato, d: { inicio?: unknown; meses?: unknown; canonHoy?: unknown; canonDesde?: unknown }): Contrato => ({
  ...c,
  inicio: fechaValida(d.inicio) ?? c.inicio,
  meses: meses(d.meses) ?? c.meses,
  canonHoy: numero(d.canonHoy) ?? c.canonHoy,
  canonDesde: fechaValida(d.canonDesde) ?? c.canonDesde,
});
