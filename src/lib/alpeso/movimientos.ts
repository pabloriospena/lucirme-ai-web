// Al Peso: movimientos, categorías y las cuentas del tablero. Sin dependencias, porque corre igual en el navegador
// (sin cuenta) y en el servidor (con cuenta). No se guardan números de cuenta ni de tarjeta.

export const CATEGORIAS_GASTO = [
  "Mercado", "Restaurantes", "Transporte", "Vivienda", "Servicios", "Salud", "Educación", "Suscripciones",
  "Compras", "Viajes", "Ocio", "Pago de deuda", "Transferencias", "Otros",
] as const;
export const CATEGORIAS_INGRESO = ["Sueldo y pagos", "Transferencias recibidas", "Otros ingresos"] as const;
/** Mueven plata pero no son gasto ni ingreso, así que no entran en las cuentas. */
export const CATEGORIAS_NEUTRAS = ["Entre mis cuentas", "Avance de tarjeta", "Pago de tarjeta", "Efectivo", "Inversión"] as const;

export type Sentido = "sale" | "entra";
export type Tipo = "gasto" | "ingreso" | "neutro";
export type Medio = "Tarjeta débito" | "Tarjeta de crédito" | "Cuenta" | "Efectivo" | "";

export interface Movimiento {
  id: string;
  /** AAAA-MM-DD */
  fecha: string;
  hora: string;
  /** En pesos, siempre positivo. */
  monto: number;
  sentido: Sentido;
  categoria: string;
  detalle: string;
  medio: Medio;
  origen: "banco" | "mano";
  /** El detalle no identifica a nadie, así que una corrección no se le aplica a los demás. */
  generico?: boolean;
}
export type Nuevo = Omit<Movimiento, "id" | "categoria"> & { categoria?: string };

export interface Estado {
  movimientos: Movimiento[];
  /** Lo que la persona ya corrigió: "sale:exito la ceja" → categoría. */
  reglas: Record<string, string>;
  /** Tope del mes por categoría, en pesos. */
  topes: Record<string, number>;
}

export const MAX_MOVIMIENTOS = 6000;
export const MAX_MONTO = 100_000_000_000;

export const estadoVacio = (): Estado => ({ movimientos: [], reglas: {}, topes: {} });

export const categoriasDe = (sentido: Sentido): string[] => [
  ...(sentido === "sale" ? CATEGORIAS_GASTO : CATEGORIAS_INGRESO), ...CATEGORIAS_NEUTRAS,
];

export const tipoDe = (m: Pick<Movimiento, "categoria" | "sentido">): Tipo =>
  (CATEGORIAS_NEUTRAS as readonly string[]).includes(m.categoria) ? "neutro" : m.sentido === "sale" ? "gasto" : "ingreso";

export const sinTildes = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Quita números que puedan ser de cuenta, tarjeta, llave o celular. */
export const limpiarDetalle = (t: unknown): string =>
  String(t ?? "")
    .replace(/[\u0000-\u001f<>]/g, " ")
    .replace(/\*+\s?\d+/g, "")
    .replace(/(?<![\p{L}])\d(?:[\s.-]?\d){5,}/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);

const PALABRAS: [string, RegExp][] = [
  ["Pago de deuda", /zona pagos|cuota (de )?credito|libre inversion|credito hipotecario/],
  ["Salud", /drogueria|farmacia|cruz verde|clinica|hospital|odonto|\beps\b|laboratorio|enlace operativo|aportes en linea|soi /],
  ["Mercado", /\bexito\b|olimpica|tienda d1|\bd1\b|tiendas ara|jumbo|carulla|makro|pricesmart|supertienda|supermercado|surtimax|\beuro\b|mercado(?!\s?libre)|fruver|carniceria/],
  ["Restaurantes", /restaurante|crepes|waffles|mcdonald|burger|pizza|frisby|kokoriko|corral|juan valdez|starbucks|\bcafe\b|rappi|ifood|domicilios|panaderia|helader/],
  ["Transporte", /\beds\b|texaco|terpel|primax|biomax|gasolina|\buber\b|didi|cabify|parqueadero|parking|peaje|f2x|flypass|serviteca|taller|soat/],
  ["Viajes", /hotel|jetsmart|avianca|latam|wingo|airbnb|booking|despegar|aeropuerto/],
  ["Suscripciones", /google|netflix|spotify|anthropic|claude|openai|chatgpt|apple\.com|icloud|disney|hbo|youtube|microsoft|amazon prime|canva|vercel/],
  ["Servicios", /\bepm\b|claro|movistar|\btigo\b|\betb\b|vanti|gas natural|acueducto|energia|internet/],
  ["Vivienda", /arriendo|administracion|unidad residencial|conjunto|inmobiliaria/],
  ["Educación", /universidad|colegio|eafit|curso|platzi|libreria|jardin infantil/],
  ["Ocio", /\bcine|teatro|boleta|tuboleta|gimnasio|\bgym\b|bar /],
  ["Compras", /alkosto|ktronix|falabella|homecenter|mercado ?libre|amazon|zara|arturo calle|decathlon|miniso|almacen/],
];

export const claveDe = (m: Pick<Movimiento, "sentido" | "detalle">) => `${m.sentido}:${sinTildes(m.detalle).replace(/\s+/g, " ").trim()}`;

export const categorizar = (m: Pick<Movimiento, "sentido" | "detalle" | "categoria" | "generico"> | Nuevo, reglas: Record<string, string>): string => {
  const regla = !m.generico && reglas[claveDe(m)];
  if (regla && categoriasDe(m.sentido).includes(regla)) return regla;
  if (m.categoria && categoriasDe(m.sentido).includes(m.categoria)) return m.categoria;
  const t = sinTildes(m.detalle);
  if (m.sentido === "entra") return /transferencia/.test(t) ? "Transferencias recibidas" : "Otros ingresos";
  return PALABRAS.find(([, r]) => r.test(t))?.[0] ?? "Otros";
};

/** Para no repetir lo que ya entró desde el banco. Lo anotado a mano nunca se descarta. */
export const huella = (m: Pick<Movimiento, "fecha" | "hora" | "monto" | "sentido" | "detalle">) =>
  [m.fecha, m.hora, m.monto, m.sentido, sinTildes(m.detalle)].join("|");

export const esFecha = (f: unknown): f is string =>
  typeof f === "string" && /^20\d{2}-\d{2}-\d{2}$/.test(f) && !Number.isNaN(Date.parse(f)) && new Date(f).toISOString().slice(0, 10) === f;

export type Accion =
  | { accion: "agregar"; nuevos: Nuevo[] }
  | { accion: "categoria"; id: string; categoria: string }
  | { accion: "borrar"; id: string }
  | { accion: "tope"; categoria: string; monto: number }
  | { accion: "borrarTodo" };

export interface Hecho { estado: Estado; agregados: number; repetidos: number }

const nuevoId = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`);

/** Valida un movimiento que llega de afuera. Devuelve undefined si no sirve. */
export const validar = (n: any): Nuevo | undefined => {
  const monto = Math.round(Number(n?.monto));
  const sentido: Sentido = n?.sentido === "entra" ? "entra" : "sale";
  if (!Number.isFinite(monto) || monto <= 0 || monto > MAX_MONTO || !esFecha(n?.fecha)) return undefined;
  const medios: Medio[] = ["Tarjeta débito", "Tarjeta de crédito", "Cuenta", "Efectivo", ""];
  return {
    fecha: n.fecha,
    hora: /^\d{2}:\d{2}$/.test(n?.hora ?? "") ? n.hora : "",
    monto,
    sentido,
    detalle: limpiarDetalle(n?.detalle),
    medio: medios.includes(n?.medio) ? n.medio : "",
    origen: n?.origen === "banco" ? "banco" : "mano",
    categoria: typeof n?.categoria === "string" ? n.categoria : undefined,
    ...(n?.generico ? { generico: true } : {}),
  };
};

export const operar = (estado: Estado, a: Accion): Hecho => {
  const sin = { estado, agregados: 0, repetidos: 0 };
  if (a.accion === "agregar") {
    const vistas = new Set(estado.movimientos.filter((m) => m.origen === "banco").map(huella));
    const nuevos: Movimiento[] = [];
    let repetidos = 0;
    for (const crudo of a.nuevos) {
      const n = validar(crudo);
      if (!n || estado.movimientos.length + nuevos.length >= MAX_MOVIMIENTOS) continue;
      if (n.origen === "banco") {
        if (vistas.has(huella(n))) { repetidos++; continue; }
        vistas.add(huella(n));
      }
      const categoria = categorizar(n, estado.reglas);
      nuevos.push({ ...n, id: nuevoId(), categoria, detalle: n.detalle || categoria });
    }
    return { estado: { ...estado, movimientos: [...estado.movimientos, ...nuevos] }, agregados: nuevos.length, repetidos };
  }
  if (a.accion === "categoria") {
    const m = estado.movimientos.find((x) => x.id === a.id);
    if (!m || !categoriasDe(m.sentido).includes(a.categoria)) return sin;
    // Lo anotado sin nota lleva la categoría como detalle: no enseña una regla.
    const aprende = !m.generico && !(m.origen === "mano" && m.detalle === m.categoria);
    const clave = claveDe(m);
    const movimientos = estado.movimientos.map((x) =>
      x.id === m.id || (aprende && !x.generico && claveDe(x) === clave)
        ? { ...x, categoria: a.categoria, detalle: x.origen === "mano" && x.detalle === x.categoria ? a.categoria : x.detalle }
        : x);
    return { ...sin, estado: { ...estado, movimientos, reglas: aprende ? { ...estado.reglas, [clave]: a.categoria } : estado.reglas } };
  }
  if (a.accion === "borrar") return { ...sin, estado: { ...estado, movimientos: estado.movimientos.filter((m) => m.id !== a.id) } };
  if (a.accion === "tope") {
    if (!(CATEGORIAS_GASTO as readonly string[]).includes(a.categoria)) return sin;
    const topes = { ...estado.topes };
    const monto = Math.round(Number(a.monto));
    if (Number.isFinite(monto) && monto > 0 && monto <= MAX_MONTO) topes[a.categoria] = monto;
    else delete topes[a.categoria];
    return { ...sin, estado: { ...estado, topes } };
  }
  if (a.accion === "borrarTodo") return { ...sin, estado: estadoVacio() };
  return sin;
};

// ---------------------------------------------------------------------------------------------
// Cuentas del tablero
// ---------------------------------------------------------------------------------------------

export const hoyColombia = (ahora = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit" }).format(ahora);

const PESOS = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0, useGrouping: true });
export const pesos = (n: number) => `${n < 0 ? "-" : ""}$ ${PESOS.format(Math.abs(Math.round(n)))}`;

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export const nombreMes = (mes: string) => `${MESES[Number(mes.slice(5, 7)) - 1]} ${mes.slice(0, 4)}`;
export const diaCorto = (fecha: string) => `${Number(fecha.slice(8, 10))} de ${MESES[Number(fecha.slice(5, 7)) - 1]}`;

export const moverMes = (mes: string, n: number) => {
  const d = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)) - 1 + n, 1));
  return d.toISOString().slice(0, 7);
};
export const moverDias = (fecha: string, n: number) => new Date(Date.parse(fecha) + n * 86_400_000).toISOString().slice(0, 10);

/** El mismo día del mes siguiente, o el último si ese mes es más corto. */
const mesSiguiente = (fecha: string) => {
  const mes = moverMes(fecha.slice(0, 7), 1);
  const ultimo = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0)).getUTCDate();
  return `${mes}-${String(Math.min(Number(fecha.slice(8, 10)), ultimo)).padStart(2, "0")}`;
};

export const resumenMes = (movimientos: Movimiento[], mes: string) => {
  let entro = 0, salio = 0, n = 0;
  const porCategoria = new Map<string, number>();
  for (const m of movimientos) {
    if (m.fecha.slice(0, 7) !== mes) continue;
    n++;
    const tipo = tipoDe(m);
    if (tipo === "ingreso") entro += m.monto;
    if (tipo === "gasto") {
      salio += m.monto;
      porCategoria.set(m.categoria, (porCategoria.get(m.categoria) ?? 0) + m.monto);
    }
  }
  return { entro, salio, queda: entro - salio, n, porCategoria: [...porCategoria].sort((a, b) => b[1] - a[1]) };
};

export const semana = (movimientos: Movimiento[], hoy: string) => {
  const desde = moverDias(hoy, -6);
  const antesDesde = moverDias(hoy, -13);
  let gasto = 0, anterior = 0;
  const cats = new Map<string, number>();
  for (const m of movimientos) {
    if (tipoDe(m) !== "gasto" || m.fecha > hoy || m.fecha < antesDesde) continue;
    if (m.fecha >= desde) {
      gasto += m.monto;
      cats.set(m.categoria, (cats.get(m.categoria) ?? 0) + m.monto);
    } else anterior += m.monto;
  }
  const [mayor] = [...cats].sort((a, b) => b[1] - a[1]);
  return { desde, gasto, anterior, mayor: mayor ? { categoria: mayor[0], monto: mayor[1] } : undefined };
};

export interface PagoFijo { detalle: string; categoria: string; monto: number; fecha: string }

/**
 * Pagos que se repiten: el mismo detalle una sola vez por mes, en 2 meses o más de los últimos 4, con un valor
 * parecido. La fecha que sigue es un mes después del último.
 */
export const pagosFijos = (movimientos: Movimiento[], hoy: string): PagoFijo[] => {
  const desde = `${moverMes(hoy.slice(0, 7), -3)}-01`;
  const grupos = new Map<string, Movimiento[]>();
  for (const m of movimientos) {
    if (tipoDe(m) !== "gasto" || m.generico || m.fecha < desde || m.fecha > hoy) continue;
    if (m.origen === "mano" && m.detalle === m.categoria) continue;
    const c = claveDe(m);
    grupos.set(c, [...(grupos.get(c) ?? []), m]);
  }
  const fijos: PagoFijo[] = [];
  for (const g of grupos.values()) {
    const meses = new Set(g.map((m) => m.fecha.slice(0, 7)));
    if (meses.size < 2 || g.length !== meses.size) continue;
    const orden = [...g].sort((a, b) => a.fecha.localeCompare(b.fecha));
    const montos = g.map((m) => m.monto).sort((a, b) => a - b);
    const medio = montos[Math.floor(montos.length / 2)];
    if (montos.some((x) => Math.abs(x - medio) > medio * 0.25)) continue;
    const ultimo = orden[orden.length - 1];
    const fecha = mesSiguiente(ultimo.fecha);
    // Si pasó más de una semana sin verse, ya no se anuncia.
    if (fecha < moverDias(hoy, -7)) continue;
    fijos.push({ detalle: ultimo.detalle, categoria: ultimo.categoria, monto: ultimo.monto, fecha });
  }
  return fijos.sort((a, b) => a.fecha.localeCompare(b.fecha));
};

export const aCsv = (movimientos: Movimiento[]) => {
  // Las comillas protegen las comas. El apóstrofo evita que una hoja de cálculo lo lea como fórmula.
  const celda = (v: unknown) => {
    const t = String(v);
    return `"${(/^[=+\-@]/.test(t) ? `'${t}` : t).replaceAll('"', '""')}"`;
  };
  const filas = [...movimientos].sort((a, b) => b.fecha.localeCompare(a.fecha))
    .map((m) => [m.fecha, tipoDe(m), m.categoria, m.detalle, m.medio, m.monto].map(celda).join(","));
  return ["fecha,tipo,categoria,detalle,medio,valor", ...filas].join("\n");
};
