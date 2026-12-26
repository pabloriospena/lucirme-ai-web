// Arma el comparativo a partir de lo que la IA leyó. Las sumas, el total más bajo y la revisión de las citas
// se hacen aquí, no las hace la IA. Lo que no está escrito en la cotización queda como No indica.
import { sinTexto, type ArchivoLeido } from "./archivos.ts";

export interface Fila { concepto: string; valores: string[]; fuentes: (string | null)[]; destacada?: boolean }
export interface Alerta { titulo: string; texto: string; fuente: string; cita: string | null }
export interface Comparativo { proveedores: string[]; filas: Fila[]; alertas: Alerta[]; resumen: string; avisos: string[] }
export interface VistaParcial { proveedores: string[]; filas: Fila[]; ocultas: string[]; alertas: number; primeraAlerta: string | null }

const NO_INDICA = "No indica";
const texto = (v: unknown, max = 160) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
// La IA a veces devuelve el número como texto, por ejemplo "180.000" o "$ 2.100,50".
const numero = (v: unknown) => {
  if (typeof v === "string") {
    const s = v.replace(/COP|[$\s\u00a0]/gi, "");
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) v = Number(s.replace(/\./g, "").replace(",", "."));
    else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) v = Number(s.replace(/,/g, ""));
    else if (/^\d+([.,]\d+)?$/.test(s)) v = Number(s.replace(",", "."));
  }
  return typeof v === "number" && Number.isFinite(v) && v >= 0 && v < 1e13 ? v : null;
};
const lista = (v: unknown): any[] => (Array.isArray(v) ? v : []);
const pagina = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v > 0 ? v : null);

const moneda = (v: unknown) => {
  const m = texto(v, 8).toUpperCase();
  return /^[A-Z]{3}$/.test(m) ? m : "COP";
};
export const dinero = (n: number, m = "COP") =>
  `${m === "COP" ? "$" : m} ${n.toLocaleString("es-CO", { useGrouping: "always", maximumFractionDigits: 2 })}`;

const plano = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");
const cifras = (s: string) => s.replace(/(?<=\d)[.,' \u00a0](?=\d{3}(?!\d))/g, "");

/** Página donde está la cita, o null si no está escrita así en el archivo. */
const paginaDeCita = (a: ArchivoLeido, cita: string, sugerida: number | null) => {
  const buscada = plano(cita);
  if (buscada.length < 8) return null;
  const orden = [...a.paginas.keys()].sort((x, y) => Number(y + 1 === sugerida) - Number(x + 1 === sugerida));
  const i = orden.find((k) => plano(a.paginas[k]).includes(buscada));
  return i === undefined ? null : i + 1;
};

const estaEscrito = (a: ArchivoLeido, n: number) => sinTexto(a) || cifras(a.paginas.join("\n")).includes(String(Math.trunc(n)));

interface Oferta {
  archivo: ArchivoLeido;
  nombre: string;
  moneda: string;
  detalle: string;
  subtotal: number | null;
  descuento: number;
  iva: { valor: number | null; texto: string };
  flete: { valor: number | null; texto: string };
  otros: number;
  total: number | null;
  completo: boolean;
  declarado: number | null;
  porRevisar: boolean;
  condiciones: Record<"entrega" | "forma_pago" | "vigencia" | "garantia", { texto: string; pagina: number | null }>;
  paginas: Record<"precio" | "iva" | "flete", number | null>;
}

const cargo = (dato: any, base: number | null, m: string, tipo: "IVA" | "Flete"): Oferta["iva"] => {
  const estado = texto(dato?.estado, 30);
  if (estado === "incluido") return { valor: 0, texto: "Incluido" };
  if (estado === "no_aplica") return { valor: 0, texto: "No aplica" };
  if (estado === "se_suma") {
    const pct = numero(dato?.porcentaje);
    const escrito = numero(dato?.valor);
    const valor = escrito ?? (pct !== null && pct <= 100 && base !== null ? Math.round(base * pct) / 100 : null);
    const etiqueta = tipo === "IVA" && pct !== null ? `Se suma el ${pct.toLocaleString("es-CO")} %` : "Se suma";
    return { valor, texto: valor === null ? `${etiqueta}, sin valor escrito` : `${etiqueta}, ${dinero(valor, m)}` };
  }
  if (estado === "no_incluido_sin_valor") return { valor: null, texto: "No incluido y sin valor" };
  return { valor: null, texto: NO_INDICA };
};

const oferta = (p: any, a: ArchivoLeido, orden: number): Oferta => {
  const m = moneda(p?.moneda);
  const items = lista(p?.items).slice(0, 30).map((i) => ({
    descripcion: texto(i?.descripcion, 60),
    cantidad: numero(i?.cantidad),
    precio: numero(i?.precio_unitario),
    valor: numero(i?.valor),
  }));
  const valorDe = (i: (typeof items)[number]) => i.valor ?? (i.cantidad !== null && i.precio !== null ? i.cantidad * i.precio : null);
  const sumaItems = items.length && items.every((i) => valorDe(i) !== null) ? items.reduce((t, i) => t + valorDe(i)!, 0) : null;
  const subtotal = numero(p?.subtotal) ?? sumaItems;
  const descuento = Math.min(numero(p?.descuento) ?? 0, subtotal ?? 0);
  const base = subtotal === null ? null : subtotal - descuento;
  const iva = cargo(p?.iva, base, m, "IVA");
  const flete = cargo(p?.flete, base, m, "Flete");
  const otros = lista(p?.otros_cargos).reduce((t, c) => t + (numero(c?.valor) ?? 0), 0);
  const completo = base !== null && iva.valor !== null && flete.valor !== null;
  const declarado = numero(p?.total_declarado);
  const total = base === null ? declarado : base + (iva.valor ?? 0) + (flete.valor ?? 0) + otros;
  const escritas = [...items.map((i) => i.precio ?? i.valor), declarado].filter((n): n is number => n !== null);
  const condicion = (d: any) => {
    const t = texto(d?.texto);
    // Sin dato no hay página que citar.
    return !t || /^no[ _](lo )?(indica|especifica|dice)$/i.test(t) ? { texto: NO_INDICA, pagina: null } : { texto: t, pagina: pagina(d?.pagina) };
  };
  return {
    archivo: a,
    nombre: texto(p?.proveedor, 60) || `Cotización ${orden}`,
    moneda: m,
    detalle:
      items
        .slice(0, 4)
        .map((i) => [i.cantidad !== null ? i.cantidad.toLocaleString("es-CO") : "", i.descripcion, i.precio !== null ? `a ${dinero(i.precio, m)}` : ""].filter(Boolean).join(" "))
        .filter(Boolean)
        .join(", ") + (items.length > 4 ? ` y ${items.length - 4} más` : ""),
    subtotal,
    descuento,
    iva,
    flete,
    otros,
    total,
    completo,
    declarado,
    porRevisar: escritas.some((n) => !estaEscrito(a, n)),
    condiciones: { entrega: condicion(p?.entrega), forma_pago: condicion(p?.forma_pago), vigencia: condicion(p?.vigencia), garantia: condicion(p?.garantia) },
    paginas: { precio: pagina(p?.paginas?.precio), iva: pagina(p?.paginas?.iva), flete: pagina(p?.paginas?.flete) },
  };
};

const resumenDe = (ofertas: Oferta[]) => {
  if (new Set(ofertas.map((o) => o.moneda)).size > 1) return "Las cotizaciones están en monedas distintas. Conviértelas a una sola antes de comparar los totales.";
  const completas = ofertas.filter((o) => o.completo && o.total !== null).sort((x, y) => x.total! - y.total!);
  const faltan = ofertas.filter((o) => !completas.includes(o)).map((o) => o.nombre);
  const pendiente = faltan.length ? ` Antes de decidir, pide el dato que falta a ${faltan.join(" y ")}.` : "";
  if (!completas.length) return `Ninguna cotización trae todo lo necesario para calcular el total.${pendiente}`;
  if (completas.length === 1) return `Solo ${completas[0].nombre} trae todo para calcular el total, ${dinero(completas[0].total!, completas[0].moneda)}.${pendiente}`;
  const [primera, segunda] = completas;
  const diferencia = segunda.total! - primera.total!;
  const comparado = diferencia > 0 ? ` Son ${dinero(diferencia, primera.moneda)} menos que ${segunda.nombre}.` : ` ${segunda.nombre} tiene el mismo total.`;
  return `El total más bajo entre las cotizaciones completas es el de ${primera.nombre}, ${dinero(primera.total!, primera.moneda)}.${comparado}${pendiente}`;
};

/** Junta lo que leyó la IA con los archivos. Devuelve null si no hay al menos dos cotizaciones. */
export const armarComparativo = (leido: any, archivos: ArchivoLeido[]): Comparativo | null => {
  const porArchivo = new Map<number, any>();
  for (const p of lista(leido?.proveedores)) {
    const n = Number(p?.archivo);
    if (Number.isInteger(n) && n >= 1 && n <= archivos.length && p?.es_cotizacion !== false && !porArchivo.has(n)) porArchivo.set(n, p);
  }
  const ofertas = [...porArchivo.keys()].sort((a, b) => a - b).map((n) => oferta(porArchivo.get(n), archivos[n - 1], n));
  if (ofertas.length < 2) return null;
  for (const [i, o] of ofertas.entries()) if (ofertas.slice(0, i).some((x) => x.nombre === o.nombre)) o.nombre = `${o.nombre} ${i + 1}`;

  const fuente = (o: Oferta, p: number | null) => (p === null || (o.archivo.paginas.length && p > o.archivo.paginas.length) ? null : `Página ${p}`);
  const fila = (concepto: string, dar: (o: Oferta) => [string, number | null], destacada?: boolean): Fila => {
    const datos = ofertas.map((o) => ({ o, d: dar(o) }));
    return { concepto, valores: datos.map((x) => x.d[0]), fuentes: datos.map((x) => fuente(x.o, x.d[1])), ...(destacada ? { destacada } : {}) };
  };
  const filas: Fila[] = [
    fila("Qué cotiza", (o) => [o.detalle || NO_INDICA, o.paginas.precio]),
    fila("Subtotal de la cotización", (o) => [o.subtotal === null ? NO_INDICA : dinero(o.subtotal, o.moneda), o.paginas.precio]),
    ...(ofertas.some((o) => o.descuento) ? [fila("Descuento", (o) => [o.descuento ? dinero(o.descuento, o.moneda) : "Sin descuento", null])] : []),
    fila("IVA", (o) => [o.iva.texto, o.paginas.iva]),
    fila("Flete", (o) => [o.flete.texto, o.paginas.flete]),
    ...(ofertas.some((o) => o.otros) ? [fila("Otros cargos", (o) => [o.otros ? dinero(o.otros, o.moneda) : "Sin otros cargos", null])] : []),
    fila("Total de la compra", (o) => [o.total === null ? NO_INDICA : `${dinero(o.total, o.moneda)}${o.completo ? "" : ", falta sumar lo que no indica"}`, null], true),
    fila("Entrega", (o) => [o.condiciones.entrega.texto, o.condiciones.entrega.pagina]),
    fila("Forma de pago", (o) => [o.condiciones.forma_pago.texto, o.condiciones.forma_pago.pagina]),
    fila("La oferta vence", (o) => [o.condiciones.vigencia.texto, o.condiciones.vigencia.pagina]),
    fila("Garantía", (o) => [o.condiciones.garantia.texto, o.condiciones.garantia.pagina]),
  ];

  const alertas: Alerta[] = [];
  for (const o of ofertas) {
    if (o.completo && o.declarado !== null && Math.abs(o.declarado - o.total!) > Math.max(1, o.total! * 0.01)) {
      alertas.push({
        titulo: `El total de ${o.nombre} no coincide con la suma`,
        texto: `La cotización dice ${dinero(o.declarado, o.moneda)} y la suma de sus valores da ${dinero(o.total!, o.moneda)}.`,
        fuente: o.nombre,
        cita: null,
      });
    }
  }
  for (const al of lista(leido?.alertas).slice(0, 8)) {
    const o = ofertas.find((x) => archivos[Number(al?.archivo) - 1] === x.archivo);
    const titulo = texto(al?.titulo, 90);
    const detalle = texto(al?.texto, 280);
    if (!o || !titulo || !detalle) continue;
    const cita = texto(al?.cita, 240);
    let p = pagina(al?.pagina);
    // Con texto, la cita tiene que estar escrita en el archivo. Sin texto, como en una foto, no se muestra cita.
    if (!sinTexto(o.archivo)) {
      p = paginaDeCita(o.archivo, cita, p);
      if (p === null) continue;
    }
    alertas.push({ titulo, texto: detalle, fuente: p === null ? o.nombre : `${o.nombre}, página ${p}`, cita: sinTexto(o.archivo) ? null : cita });
  }

  const avisos = [
    ...ofertas.filter((o) => o.porRevisar).map((o) => `Revisa las cifras de ${o.nombre} contra la cotización, no todas aparecen escritas igual.`),
    ...ofertas.filter((o) => sinTexto(o.archivo)).map((o) => `La cotización de ${o.nombre} se leyó como imagen. Revisa sus cifras contra el original.`),
    ...archivos.filter((a) => !ofertas.some((o) => o.archivo === a)).map((a) => `${a.nombre} no parece una cotización y quedó por fuera.`),
  ];
  return { proveedores: ofertas.map((o) => o.nombre), filas, alertas: alertas.slice(0, 5), resumen: resumenDe(ofertas), avisos };
};

/** Lo que se muestra antes de pagar. Los totales, las condiciones y las alertas no salen del servidor. */
export const vistaParcial = (c: Comparativo): VistaParcial => ({
  proveedores: c.proveedores,
  filas: c.filas.slice(0, 2),
  ocultas: c.filas.slice(2).map((f) => f.concepto),
  alertas: c.alertas.length,
  primeraAlerta: c.alertas[0]?.titulo ?? null,
});

/** Resumen en texto plano para enviar por WhatsApp o correo. Sale del dispositivo de la persona, sin enlaces a su comparativo. */
export const textoParaCompartir = (c: Comparativo, titulo: string) => {
  const totales = c.filas.find((f) => f.concepto === "Total de la compra")?.valores ?? [];
  return [
    `Comparativo de cotizaciones: ${titulo}`,
    c.resumen,
    ["Totales", ...c.proveedores.map((p, i) => `- ${p}: ${totales[i] ?? NO_INDICA}`)].join("\n"),
    c.alertas.length ? ["Para revisar antes de decidir", ...c.alertas.map((a) => `- ${a.titulo}`)].join("\n") : "",
    c.avisos.join("\n"),
    "Hecho con el comparador de LuciRMe AI: https://lucirme.com/comparador-proveedores",
  ].filter(Boolean).join("\n\n");
};

/** Enlaces que abren WhatsApp o el correo con el resumen ya escrito. La persona elige a quién. */
export const enlacesParaCompartir = (c: Comparativo, titulo: string) => {
  const texto = textoParaCompartir(c, titulo);
  const asunto = `Comparativo de cotizaciones: ${titulo.slice(0, 80)}`;
  return {
    whatsapp: `https://wa.me/?text=${encodeURIComponent(texto)}`,
    correo: `mailto:?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(texto.replace(/\n/g, "\r\n"))}`,
  };
};
