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
  origen: "banco" | "mano" | "tabla";
  /** El detalle no identifica a nadie, así que una corrección no se le aplica a los demás. */
  generico?: boolean;
  /** Cómo llegó antes de editarlo, para que pegar otra vez la misma alerta no lo repita. */
  antes?: string;
}
export type Nuevo = Omit<Movimiento, "id" | "categoria"> & { categoria?: string };

/** Lo que se paga cada mes: arriendo, servicios, cuotas. */
export interface Obligacion {
  id: string;
  nombre: string;
  monto: number;
  /** Día del mes en que vence. En meses más cortos es el último. */
  dia: number;
  categoria: string;
  /** AAAA-MM desde el que aparece. */
  desde: string;
  /** Por mes, el movimiento con el que se pagó. creado dice que lo anotó la marca de pagada. */
  pagos: Record<string, { mov: string; creado?: boolean }>;
}

export interface Estado {
  movimientos: Movimiento[];
  obligaciones: Obligacion[];
  /** Lo que la persona ya corrigió: "sale:exito la ceja" → categoría. */
  reglas: Record<string, string>;
  /** Tope del mes por categoría, en pesos. */
  topes: Record<string, number>;
  /** Ya guardó su primera tabla sin mes pago. */
  tablaUsada?: boolean;
}

export const MAX_MOVIMIENTOS = 6000;
export const MAX_MONTO = 100_000_000_000;

export const MAX_OBLIGACIONES = 60;
export const CATEGORIAS_OBLIGACION: readonly string[] = [...CATEGORIAS_GASTO, "Pago de tarjeta"];

export const estadoVacio = (): Estado => ({ movimientos: [], obligaciones: [], reglas: {}, topes: {} });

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
  | { accion: "agregar"; nuevos: Nuevo[]; gratis?: boolean }
  | { accion: "editar"; id: string; monto: number; fecha: string; detalle: string }
  | { accion: "restaurar"; mov: Movimiento; ligas: Liga[] }
  | { accion: "importar"; estado: unknown }
  | { accion: "categoria"; id: string; categoria: string }
  | { accion: "borrar"; id: string }
  | { accion: "tope"; categoria: string; monto: number }
  | { accion: "obligacion"; id?: string; nombre: string; monto: number; dia: number; categoria: string; mes: string }
  | { accion: "obligaciones"; filas: { nombre: string; monto: number; dia: number; categoria: string }[]; mes: string }
  | { accion: "quitarObligacion"; id: string }
  | { accion: "pagada"; id: string; mes: string; mov?: string }
  | { accion: "noPagada"; id: string; mes: string }
  | { accion: "borrarTodo" };

export interface Hecho { estado: Estado; agregados: number; repetidos: number }

/** La obligación que se había pagado con un movimiento. */
export interface Liga { obligacion: string; mes: string; creado?: boolean }
export const ligasDe = (e: Estado, id: string): Liga[] => e.obligaciones.flatMap((o) =>
  Object.entries(o.pagos).filter(([, p]) => p.mov === id).map(([mes, p]) => ({ obligacion: o.id, mes, creado: p.creado })));

export const MAX_IMPORTADOS = 300;
/** Lo anotado sin cuenta en este navegador pasa a la cuenta, sin repetir lo que ya está. Entra como anotado a mano. */
const importar = (estado: Estado, de: any, hoy: string): Hecho => {
  const clave = (m: Pick<Movimiento, "fecha" | "monto" | "sentido" | "detalle">) => `${m.fecha}|${m.monto}|${m.sentido}|${sinTildes(m.detalle)}`;
  const ya = new Map(estado.movimientos.map((m) => [clave(m), m.id]));
  const ids = new Map<string, string>();
  const nuevos: Movimiento[] = [];
  let repetidos = 0;
  for (const crudo of (Array.isArray(de?.movimientos) ? de.movimientos : []).slice(0, MAX_IMPORTADOS)) {
    const n = validar({ ...crudo, origen: "mano", generico: false });
    if (!n || estado.movimientos.length + nuevos.length >= MAX_MOVIMIENTOS) continue;
    const categoria = categorizar(n, estado.reglas);
    const m: Movimiento = { ...n, id: nuevoId(), categoria, detalle: n.detalle || categoria };
    const igual = ya.get(clave(m));
    if (igual) { repetidos++; ids.set(String(crudo?.id), igual); continue; }
    ids.set(String(crudo?.id), m.id);
    nuevos.push(m);
  }
  let actual: Estado = { ...estado, movimientos: [...estado.movimientos, ...nuevos] };
  for (const o of (Array.isArray(de?.obligaciones) ? de.obligaciones : []).slice(0, MAX_OBLIGACIONES)) {
    const nombre = limpiarDetalle(o?.nombre).slice(0, 40).trim();
    if (actual.obligaciones.some((x) => sinTildes(x.nombre) === sinTildes(nombre))) continue;
    const con = operar(actual, { accion: "obligacion", nombre, monto: Number(o?.monto), dia: Number(o?.dia), categoria: String(o?.categoria), mes: String(o?.desde) }, hoy).estado;
    if (con === actual) continue;
    const creada = con.obligaciones.at(-1)!;
    const usados = ligados(actual.obligaciones);
    const pagos = Object.fromEntries(Object.entries(o?.pagos ?? {}).flatMap(([mes, p]: [string, any]) => {
      const mov = ids.get(String(p?.mov));
      return esMes(mes) && mov && !usados.has(mov) ? [[mes, { mov, ...(p.creado ? { creado: true } : {}) }]] : [];
    }));
    actual = { ...con, obligaciones: con.obligaciones.map((x) => (x.id === creada.id ? { ...creada, pagos } : x)) };
  }
  const topes = { ...actual.topes };
  for (const [c, v] of Object.entries(de?.topes ?? {})) {
    const monto = Math.round(Number(v));
    if (!topes[c] && (CATEGORIAS_GASTO as readonly string[]).includes(c) && monto > 0 && monto <= MAX_MONTO) topes[c] = monto;
  }
  return { estado: { ...actual, topes }, agregados: nuevos.length, repetidos };
};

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
    origen: n?.origen === "banco" || n?.origen === "tabla" ? n.origen : "mano",
    categoria: typeof n?.categoria === "string" ? n.categoria : undefined,
    ...(n?.generico ? { generico: true } : {}),
  };
};

const esMes = (m: unknown): m is string => typeof m === "string" && /^20\d{2}-(0[1-9]|1[0-2])$/.test(m);

export const fechaDe = (mes: string, dia: number) => {
  const ultimo = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0)).getUTCDate();
  return `${mes}-${String(Math.min(dia, ultimo)).padStart(2, "0")}`;
};

const ligados = (obligaciones: Obligacion[]) => new Set(obligaciones.flatMap((o) => Object.values(o.pagos).map((p) => p.mov)));

/** El detalle del movimiento nombra la obligación. Lo anotado sin nota lleva la categoría y no cuenta. */
const seNombran = (o: Pick<Obligacion, "nombre">, m: Pick<Movimiento, "detalle" | "categoria">) => {
  const a = sinTildes(o.nombre).trim(), b = sinTildes(m.detalle).trim();
  return a.length >= 3 && b.length >= 3 && b !== sinTildes(m.categoria) && (a.includes(b) || b.includes(a));
};
const cerca = (a: number, b: number) => Math.abs(a - b) <= b * 0.25;

/** Puede ser el pago de una obligación: una salida que es gasto o pago de tarjeta. */
const puedePagar = (m: Movimiento) => m.sentido === "sale" && (tipoDe(m) === "gasto" || m.categoria === "Pago de tarjeta");

/** El movimiento del mes que parece ser el pago y todavía no paga otra obligación. */
export const candidatoDe = (e: Estado, o: Obligacion, mes: string): Movimiento | undefined => {
  const usados = ligados(e.obligaciones);
  const libres = e.movimientos.filter((m) => m.fecha.slice(0, 7) === mes && puedePagar(m) && !usados.has(m.id));
  const [porNombre] = libres.filter((m) => seNombran(o, m) && cerca(m.monto, o.monto))
    .sort((a, b) => Math.abs(a.monto - o.monto) - Math.abs(b.monto - o.monto));
  return porNombre ?? libres.find((m) => m.monto === o.monto);
};

/**
 * Si la persona marcó algo como pagado y después llega la alerta de ese pago, queda solo la del banco,
 * para no contarlo dos veces.
 */
const conciliar = (estado: Estado, nuevos: Movimiento[]): Estado => {
  let movimientos = [...estado.movimientos, ...nuevos];
  if (!estado.obligaciones.length) return { ...estado, movimientos };
  const usados = new Set<string>();
  const obligaciones = estado.obligaciones.map((o) => {
    const pagos = { ...o.pagos };
    for (const [mes, p] of Object.entries(pagos)) {
      if (!p.creado) continue;
      const anotado = movimientos.find((m) => m.id === p.mov);
      const banco = anotado && nuevos.find((m) => m.origen !== "mano" && !usados.has(m.id) && m.fecha.slice(0, 7) === mes &&
        puedePagar(m) && (m.monto === anotado.monto || (seNombran(o, m) && cerca(m.monto, anotado.monto))));
      if (!banco) continue;
      usados.add(banco.id);
      movimientos = movimientos.filter((m) => m.id !== anotado.id)
        .map((m) => (m.id === banco.id ? { ...m, categoria: anotado.categoria } : m));
      pagos[mes] = { mov: banco.id };
    }
    return { ...o, pagos };
  });
  return { ...estado, movimientos, obligaciones };
};

export const operar = (estado: Estado, a: Accion, hoy = hoyColombia()): Hecho => {
  const sin = { estado, agregados: 0, repetidos: 0 };
  if (a.accion === "agregar") {
    if (a.gratis && estado.tablaUsada) return sin;
    const vistas = new Set(estado.movimientos.filter((m) => m.origen === "banco").map((m) => m.antes ?? huella(m)));
    const nuevos: Movimiento[] = [];
    let repetidos = 0;
    // Una tabla no trae la hora y nombra distinto, así que se compara por fecha, valor y sentido, contando cuántos hay.
    const clave = (m: Pick<Movimiento, "fecha" | "monto" | "sentido">) => `${m.fecha}|${m.monto}|${m.sentido}`;
    const contar = (lista: Movimiento[]) => lista.reduce((c, m) => c.set(clave(m), (c.get(clave(m)) ?? 0) + 1), new Map<string, number>());
    const todos = contar(estado.movimientos);
    const deTabla = contar(estado.movimientos.filter((m) => m.origen === "tabla"));
    const gastar = (c: Map<string, number>, k: string) => {
      if (!c.get(k)) return false;
      c.set(k, c.get(k)! - 1);
      return true;
    };
    for (const crudo of a.nuevos) {
      const n = validar(crudo);
      if (!n || estado.movimientos.length + nuevos.length >= MAX_MOVIMIENTOS) continue;
      if (n.origen === "tabla" && gastar(todos, clave(n))) { repetidos++; continue; }
      if (n.origen === "banco") {
        if (vistas.has(huella(n)) || gastar(deTabla, clave(n))) { repetidos++; continue; }
        vistas.add(huella(n));
      }
      const categoria = categorizar(n, estado.reglas);
      nuevos.push({ ...n, id: nuevoId(), categoria, detalle: n.detalle || categoria });
    }
    const listo = conciliar(estado, nuevos);
    return { estado: a.gratis && nuevos.length ? { ...listo, tablaUsada: true } : listo, agregados: nuevos.length, repetidos };
  }
  if (a.accion === "importar") return importar(estado, a.estado, hoy);
  if (a.accion === "editar") {
    const m = estado.movimientos.find((x) => x.id === a.id);
    const monto = Math.round(Number(a.monto));
    if (!m || !Number.isFinite(monto) || monto <= 0 || monto > MAX_MONTO || !esFecha(a.fecha)) return sin;
    const nuevo: Movimiento = {
      ...m, monto, fecha: a.fecha, detalle: limpiarDetalle(a.detalle) || m.categoria,
      ...(m.origen === "banco" ? { antes: m.antes ?? huella(m) } : {}),
    };
    // Si cambia de mes, ya no paga la obligación del mes anterior.
    const obligaciones = estado.obligaciones.map((o) => ({
      ...o, pagos: Object.fromEntries(Object.entries(o.pagos).filter(([mes, p]) => p.mov !== m.id || mes === a.fecha.slice(0, 7))),
    }));
    return { ...sin, estado: { ...estado, obligaciones, movimientos: estado.movimientos.map((x) => (x.id === m.id ? nuevo : x)) } };
  }
  if (a.accion === "restaurar") {
    const n = validar(a.mov);
    const id = String((a.mov as any)?.id ?? "").slice(0, 64);
    if (!n || !id || estado.movimientos.some((x) => x.id === id) || estado.movimientos.length >= MAX_MOVIMIENTOS) return sin;
    const categoria = categorizar(n, estado.reglas);
    const antes = typeof a.mov.antes === "string" ? a.mov.antes.slice(0, 200) : undefined;
    const m: Movimiento = { ...n, id, categoria: categoriasDe(n.sentido).includes(a.mov.categoria) ? a.mov.categoria : categoria, detalle: n.detalle || categoria, ...(antes ? { antes } : {}) };
    const ligas = Array.isArray(a.ligas) ? a.ligas : [];
    const obligaciones = estado.obligaciones.map((o) => {
      const pagos = { ...o.pagos };
      for (const l of ligas) if (l.obligacion === o.id && esMes(l.mes) && !pagos[l.mes]) pagos[l.mes] = { mov: id, ...(l.creado ? { creado: true } : {}) };
      return { ...o, pagos };
    });
    return { ...sin, agregados: 1, estado: { ...estado, obligaciones, movimientos: [...estado.movimientos, m] } };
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
  if (a.accion === "borrar") {
    // Sin el movimiento, ese mes vuelve a quedar por pagar.
    const obligaciones = estado.obligaciones.map((o) => ({ ...o, pagos: Object.fromEntries(Object.entries(o.pagos).filter(([, p]) => p.mov !== a.id)) }));
    return { ...sin, estado: { ...estado, obligaciones, movimientos: estado.movimientos.filter((m) => m.id !== a.id) } };
  }
  if (a.accion === "obligacion") {
    const nombre = limpiarDetalle(a.nombre).slice(0, 40).trim();
    const monto = Math.round(Number(a.monto));
    const dia = Number(a.dia);
    if (!nombre || !Number.isFinite(monto) || monto <= 0 || monto > MAX_MONTO || !Number.isInteger(dia) || dia < 1 || dia > 31 ||
      !CATEGORIAS_OBLIGACION.includes(a.categoria)) return sin;
    const datos = { nombre, monto, dia, categoria: a.categoria };
    if (a.id) {
      if (!estado.obligaciones.some((o) => o.id === a.id)) return sin;
      return { ...sin, estado: { ...estado, obligaciones: estado.obligaciones.map((o) => (o.id === a.id ? { ...o, ...datos } : o)) } };
    }
    if (estado.obligaciones.length >= MAX_OBLIGACIONES) return sin;
    const actual = hoy.slice(0, 7);
    const desde = esMes(a.mes) && a.mes < actual ? a.mes : actual;
    return { ...sin, estado: { ...estado, obligaciones: [...estado.obligaciones, { id: nuevoId(), ...datos, desde, pagos: {} }] } };
  }
  if (a.accion === "obligaciones") {
    // La que ya está con el mismo nombre se actualiza en lugar de repetirse.
    let actual = estado, agregados = 0, repetidos = 0;
    for (const f of a.filas) {
      const ya = actual.obligaciones.find((o) => sinTildes(o.nombre) === sinTildes(String(f.nombre)).trim());
      const siguiente = operar(actual, { accion: "obligacion", ...f, id: ya?.id, mes: a.mes }, hoy).estado;
      if (siguiente === actual) continue;
      if (ya) repetidos++; else agregados++;
      actual = siguiente;
    }
    return { estado: actual, agregados, repetidos };
  }
  if (a.accion === "quitarObligacion") return { ...sin, estado: { ...estado, obligaciones: estado.obligaciones.filter((o) => o.id !== a.id) } };
  if (a.accion === "pagada" || a.accion === "noPagada") {
    const o = estado.obligaciones.find((x) => x.id === a.id);
    if (!o || !esMes(a.mes) || a.mes < o.desde || a.mes > hoy.slice(0, 7)) return sin;
    const con = (pagos: Obligacion["pagos"]) => estado.obligaciones.map((x) => (x.id === o.id ? { ...x, pagos } : x));
    const pago = o.pagos[a.mes];
    if (a.accion === "noPagada") {
      if (!pago) return sin;
      const { [a.mes]: _quitado, ...pagos } = o.pagos;
      // Solo se borra lo que la marca anotó. Lo del banco o lo anotado aparte se queda.
      const movimientos = pago.creado ? estado.movimientos.filter((m) => m.id !== pago.mov) : estado.movimientos;
      return { ...sin, estado: { ...estado, movimientos, obligaciones: con(pagos) } };
    }
    if (pago) return sin;
    if (a.mov) {
      const usados = ligados(estado.obligaciones);
      const m = estado.movimientos.find((x) => x.id === a.mov && x.fecha.slice(0, 7) === a.mes && puedePagar(x) && !usados.has(x.id));
      if (!m) return sin;
      // Un arriendo que salió como transferencia cuenta en la categoría de la obligación.
      const movimientos = estado.movimientos.map((x) =>
        x.id === m.id && (x.categoria === "Otros" || x.categoria === "Transferencias") ? { ...x, categoria: o.categoria } : x);
      return { ...sin, estado: { ...estado, movimientos, obligaciones: con({ ...o.pagos, [a.mes]: { mov: m.id } }) } };
    }
    if (estado.movimientos.length >= MAX_MOVIMIENTOS) return sin;
    const m: Movimiento = {
      id: nuevoId(), fecha: a.mes === hoy.slice(0, 7) ? hoy : fechaDe(a.mes, o.dia), hora: "", monto: o.monto, sentido: "sale",
      categoria: o.categoria, detalle: o.nombre, medio: "", origen: "mano",
    };
    return { ...sin, agregados: 1, estado: { ...estado, movimientos: [...estado.movimientos, m], obligaciones: con({ ...o.pagos, [a.mes]: { mov: m.id, creado: true } }) } };
  }
  if (a.accion === "tope") {
    if (!(CATEGORIAS_GASTO as readonly string[]).includes(a.categoria)) return sin;
    const topes = { ...estado.topes };
    const monto = Math.round(Number(a.monto));
    if (Number.isFinite(monto) && monto > 0 && monto <= MAX_MONTO) topes[a.categoria] = monto;
    else delete topes[a.categoria];
    return { ...sin, estado: { ...estado, topes } };
  }
  if (a.accion === "borrarTodo") return { ...sin, estado: { ...estadoVacio(), ...(estado.tablaUsada ? { tablaUsada: true } : {}) } };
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

export interface DelMes {
  obligacion: Obligacion;
  vence: string;
  estado: "pagada" | "vencida" | "hoy" | "pendiente";
  pago?: Movimiento;
  candidato?: Movimiento;
}

/** Las obligaciones de un mes: primero lo que falta, por fecha, y después lo pagado. */
export const obligacionesDe = (e: Estado, mes: string, hoy: string) => {
  const filas: DelMes[] = e.obligaciones.filter((o) => mes >= o.desde).map((o) => {
    const vence = fechaDe(mes, o.dia);
    const pago = o.pagos[mes] && e.movimientos.find((m) => m.id === o.pagos[mes].mov);
    if (pago) return { obligacion: o, vence, estado: "pagada", pago };
    return { obligacion: o, vence, estado: vence < hoy ? "vencida" : vence === hoy ? "hoy" : "pendiente", candidato: candidatoDe(e, o, mes) };
  });
  // Un mismo movimiento no se ofrece para dos obligaciones.
  const ofrecidos = new Set<string>();
  for (const f of filas.sort((a, b) => Number(a.estado === "pagada") - Number(b.estado === "pagada") || a.vence.localeCompare(b.vence))) {
    if (!f.candidato) continue;
    if (ofrecidos.has(f.candidato.id)) f.candidato = undefined;
    else ofrecidos.add(f.candidato.id);
  }
  const porPagar = filas.filter((f) => f.estado !== "pagada");
  const falta = porPagar.reduce((t, f) => t + f.obligacion.monto, 0);
  return {
    filas,
    falta,
    // El pago de tarjeta no resta otra vez: las compras ya están en los gastos.
    faltaGasto: porPagar.filter((f) => f.obligacion.categoria !== "Pago de tarjeta").reduce((t, f) => t + f.obligacion.monto, 0),
    total: falta + filas.reduce((t, f) => t + (f.pago?.monto ?? 0), 0),
  };
};

export interface Cambio { nombre: string; antes: number; ahora: number }

/**
 * Qué cambió de precio frente al mes anterior: lo que se paga una sola vez en cada mes (arriendo, servicios,
 * suscripciones) y el total de cada categoría. Del mes en curso se compara hasta el mismo día.
 */
export const cambiosDePrecio = (e: Estado, mes: string, hoy: string) => {
  const anterior = moverMes(mes, -1);
  const meses = [anterior, mes];
  const porId = new Map(e.movimientos.map((m) => [m.id, m]));
  const usados = ligados(e.obligaciones);
  const pares: Cambio[] = [];
  for (const o of e.obligaciones) {
    const [a, b] = meses.map((x) => porId.get(o.pagos[x]?.mov ?? ""));
    if (a && b) pares.push({ nombre: o.nombre, antes: a.monto, ahora: b.monto });
  }
  const grupos = new Map<string, Movimiento[]>();
  for (const m of e.movimientos) {
    if (usados.has(m.id) || tipoDe(m) !== "gasto" || m.generico || !meses.includes(m.fecha.slice(0, 7))) continue;
    if (m.origen === "mano" && m.detalle === m.categoria) continue;
    grupos.set(claveDe(m), [...(grupos.get(claveDe(m)) ?? []), m]);
  }
  for (const g of grupos.values()) {
    const [a, b] = meses.map((x) => g.filter((m) => m.fecha.slice(0, 7) === x));
    if (a.length === 1 && b.length === 1) pares.push({ nombre: b[0].detalle, antes: a[0].monto, ahora: b[0].monto });
  }
  const cambios = pares.filter((p) => Math.abs(p.ahora - p.antes) >= p.antes * 0.01)
    .sort((a, b) => Math.abs(b.ahora - b.antes) - Math.abs(a.ahora - a.antes));

  const corte = mes === hoy.slice(0, 7) ? Number(hoy.slice(8, 10)) : 31;
  const hasta = (x: string) => new Map(resumenMes(e.movimientos.filter((m) => Number(m.fecha.slice(8, 10)) <= corte), x).porCategoria);
  const [antes, ahora] = meses.map(hasta);
  const categorias = [...new Set([...antes.keys(), ...ahora.keys()])]
    .map((nombre) => ({ nombre, antes: antes.get(nombre) ?? 0, ahora: ahora.get(nombre) ?? 0 }))
    .filter((c) => c.antes && c.ahora !== c.antes)
    .sort((a, b) => Math.abs(b.ahora - b.antes) - Math.abs(a.ahora - a.antes))
    .slice(0, 4);
  return { anterior, cambios, iguales: pares.length - cambios.length, categorias, parcial: corte < 31, hayAnterior: antes.size > 0 };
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
/** Solo lo que de verdad llega como cobro. La gasolina o el mercado se repiten pero no son pagos que vienen. */
const CATEGORIAS_FIJAS = ["Suscripciones", "Servicios", "Vivienda", "Pago de deuda", "Educación"];

/**
 * Pagos que se repiten: el mismo detalle una sola vez por mes, en 2 meses o más de los últimos 4, con un valor
 * parecido. La fecha que sigue es un mes después del último.
 */
export const pagosFijos = (movimientos: Movimiento[], hoy: string, obligaciones: Obligacion[] = []): PagoFijo[] => {
  const desde = `${moverMes(hoy.slice(0, 7), -3)}-01`;
  const grupos = new Map<string, Movimiento[]>();
  for (const m of movimientos) {
    if (tipoDe(m) !== "gasto" || !CATEGORIAS_FIJAS.includes(m.categoria) || m.generico || m.fecha < desde || m.fecha > hoy) continue;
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
    // Lo que ya es una obligación se ve allá.
    const usados = ligados(obligaciones);
    if (g.some((m) => usados.has(m.id)) || obligaciones.some((o) => seNombran(o, ultimo))) continue;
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

/** Lo que queda después de lo que salió y de lo que falta pagar este mes, y cuánto es por día. */
export const libreDe = (e: Estado, mes: string, hoy: string) => {
  const r = resumenMes(e.movimientos, mes);
  const actual = mes === hoy.slice(0, 7);
  const { falta, faltaGasto } = actual ? obligacionesDe(e, mes, hoy) : { falta: 0, faltaGasto: 0 };
  const libre = r.entro - r.salio - faltaGasto;
  const dias = actual ? Number(fechaDe(mes, 31).slice(8, 10)) - Number(hoy.slice(8, 10)) + 1 : 0;
  return { ...r, actual, falta, faltaGasto, libre, dias, porDia: actual && libre > 0 ? Math.floor(libre / dias) : 0 };
};

export type Sigue =
  | { tipo: "gasto" | "guardar" | "ingreso" | "fijo"; paso: number }
  | { tipo: "vencida"; fila: DelMes }
  | { tipo: "ingresoMes" | "semana" }
  | { tipo: "otros"; cuantos: number };

/** La única cosa que sigue. Primero los 4 pasos de arranque y después lo que esté pendiente. */
export const sigueDe = (e: Estado, hoy: string, guardado: boolean): Sigue => {
  if (!e.movimientos.some((m) => tipoDe(m) === "gasto")) return { tipo: "gasto", paso: 1 };
  if (!guardado) return { tipo: "guardar", paso: 2 };
  if (!e.movimientos.some((m) => tipoDe(m) === "ingreso")) return { tipo: "ingreso", paso: 3 };
  if (!e.obligaciones.length) return { tipo: "fijo", paso: 4 };
  const mes = hoy.slice(0, 7);
  const vencida = obligacionesDe(e, mes, hoy).filas.find((f) => f.estado === "vencida" || f.estado === "hoy");
  if (vencida) return { tipo: "vencida", fila: vencida };
  if (!resumenMes(e.movimientos, mes).entro) return { tipo: "ingresoMes" };
  const cuantos = e.movimientos.filter((m) => m.fecha.startsWith(mes) && m.categoria === "Otros").length;
  return cuantos ? { tipo: "otros", cuantos } : { tipo: "semana" };
};
