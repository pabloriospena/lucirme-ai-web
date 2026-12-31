// Ideas de proyectos (db/035). El formulario de filtro de /proyectos/nuevo, la revisión de /proyectos/ideas y los
// borradores de correo que Pablo envía desde su propio correo. Desde aquí no sale ningún correo a quien escribe.
import type { Db } from "./cuenta-datos.ts";

export const RUTA_NUEVA_IDEA = "/proyectos/nuevo";
export const RUTA_IDEAS = "/proyectos/ideas";
export const RUTA_CONDICIONES = "/terminos/proyectos";

// Lo que Pablo decidió el 24 dic 2026: cobro directo, sin parte de las ventas. No sumar plazos ni condiciones que él no
// haya dado. No hay cobro en línea, el pago se arregla por correo.
/** Desde cuánto cuesta un prototipo. */
export const PRECIO_DESDE = "500.000 COP";
export const PRECIO = `El prototipo cuesta desde $${PRECIO_DESDE}, la mitad se paga al empezar y la otra mitad al entregar.`;
export const ACUERDO = `Enviar tu idea es gratis. Si la aprobamos, el prototipo cuesta desde $${PRECIO_DESDE}, la mitad se paga al empezar y la otra mitad al entregar.`;

export const ETAPAS = { idea: "Es solo una idea", manual: "Ya lo hago a mano o en hojas de cálculo", algo: "Ya tengo algo construido" } as const;
export const PLAZOS = { mes: "En este mes", trimestre: "En uno a tres meses", sinafan: "Sin afán" } as const;
export const PRESUPUESTOS = { si: "Sí", depende: "Depende de lo que cueste", no: "Todavía no" } as const;
export const ESTADOS = { nueva: "Por revisar", aprobada: "Aprobadas", prototipo: "Con prototipo", rechazada: "Rechazadas" } as const;
export type Estado = keyof typeof ESTADOS;

export interface DatosIdea {
  titulo: string;
  problema: string;
  quien: string;
  hoy: string;
  etapa: keyof typeof ETAPAS;
  plazo: keyof typeof PLAZOS;
  presupuesto: keyof typeof PRESUPUESTOS;
  enlace?: string;
  whatsapp?: string;
  empresa?: string;
}
// Reto de co-creadores (29 dic 2026), /proyectos/reto. Proponer no cuesta. Pablo elige un par de ideas y las construye y
// quien la propuso la vende. De cada venta LuciRMe AI se queda con el 40% y se descuentan las comisiones de la pasarela.
// El producto queda bajo la marca LuciRMe AI y LuciRMe pone la plataforma, los pagos y lo que cueste tenerlo encendido.
// No ha dicho cómo ni cada cuánto se entrega la plata a quien vende, soporte ni de quién es el código. No sumar nada de eso.
export const RUTA_RETO = "/proyectos/reto";
export const CIERRE_RETO = "2027-01-01T05:00:00Z"; // medianoche del jueves 31 de diciembre en Bogotá
export const retoAbierto = (ahora = Date.now()) => ahora < Date.parse(CIERRE_RETO);
export const CONDICIONES_RETO = [
  "Enviar tu idea es gratis y no garantiza que la construyamos.",
  "Elegimos un par de ideas y las construimos.",
  "Si construimos la tuya, la vendes tú. No pagas nada para entrar.",
  "De cada venta, LuciRMe AI se queda con el 40% y se descuentan las comisiones de la pasarela de pago. Lo demás es para ti.",
  "El producto queda bajo la marca LuciRMe AI, como Comparopóliza y nuestros otros productos.",
  "Ponemos la plataforma y los pagos, y lo que cueste tener el producto encendido lo asumimos nosotros.",
  "Tu idea no se publica.",
];

/** Las microSaaS publicadas, como ejemplo en el formulario del reto. La caja a 90 días no entra. */
export const EJEMPLOS_RETO = [
  { nombre: "Comparopóliza", ruta: "/comparopoliza", frase: "Compara cotizaciones de seguros en PDF para corredores." },
  { nombre: "Comparador de proveedores", ruta: "/comparador-proveedores", frase: "Pone las cotizaciones de tus proveedores lado a lado en una tabla." },
  { nombre: "Propuesta Express", ruta: "/propuesta-express", frase: "Convierte las notas o el audio de una llamada en una propuesta comercial." },
  { nombre: "Arriendo al Día", ruta: "/arriendo-al-dia", frase: "Lee tu contrato de arriendo y te da las fechas, el reajuste y la carta." },
  { nombre: "Metas y propósitos", ruta: "/metas", frase: "Define tus metas del año, registra avances y gana diplomas." },
  { nombre: "Al Peso", ruta: "/al-peso", frase: "Junta tus gastos e ingresos del mes en un tablero." },
  { nombre: "Nómina 2027", ruta: "/nomina-2027", frase: "Calcula cuánto sube la nómina de una empresa en 2027." },
  { nombre: "Regalo de San Valentín", ruta: "/san-valentin", frase: "Un regalo con fotos, canción y mensaje que se manda como enlace." },
  { nombre: "Tarjetas para mamá y papá", ruta: "/dia-de-la-madre", frase: "Los hijos suman mensajes y fotos en una sola tarjeta." },
  { nombre: "Amigo secreto", ruta: "/amigo-secreto", frase: "Sortea el grupo y manda a cada quien su enlace." },
];

export interface DatosReto {
  tipo: "reto";
  titulo: string;
  problema: string;
  quien: string;
  venta: string;
  pago: string;
  whatsapp: string;
}
export type Datos = DatosIdea | DatosReto;
export const esReto = (d: Datos): d is DatosReto => "tipo" in d && d.tipo === "reto";

export interface Idea {
  id: string;
  estado: Estado;
  nombre: string;
  correo: string;
  datos: Datos;
  prototipo_url: string | null;
  created_at: string | Date;
}
export type Errores = Record<string, string>;
type Campos = { get: (nombre: string) => unknown };

export const esCorreo = (v: string) => /^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/.test(v);

/** Solo https y con un dominio de verdad. Devuelve el enlace o undefined. */
export const enlaceSeguro = (v: string): string | undefined => {
  const t = v.trim();
  if (!t || t.length > 500 || /\s/.test(t)) return undefined;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`);
    return u.protocol === "https:" && u.hostname.includes(".") && !u.username && !u.password ? u.href : undefined;
  } catch { return undefined; }
};

export const leerIdea = (f: Campos) => {
  const t = (n: string, max: number) => String(f.get(n) ?? "").trim().slice(0, max);
  const errores: Errores = {};
  const pedir = (n: string, max: number, falta: string) => {
    const v = t(n, max);
    if (!v) errores[n] = falta;
    return v;
  };
  const elegir = <T extends string>(n: string, opciones: Record<T, string>): T => {
    const v = t(n, 20);
    if (!Object.hasOwn(opciones, v)) errores[n] = "Elige una opción.";
    return v as T;
  };
  const nombre = pedir("nombre", 80, "Escribe tu nombre.");
  const correo = t("correo", 160).toLowerCase();
  if (!esCorreo(correo)) errores.correo = "Escribe un correo válido.";
  const datos: DatosIdea = {
    titulo: pedir("titulo", 120, "Escribe tu idea en una frase."),
    problema: pedir("problema", 800, "Cuéntanos qué problema resuelve."),
    quien: pedir("quien", 200, "Cuéntanos quién lo va a usar."),
    hoy: pedir("hoy", 500, "Cuéntanos cómo se resuelve hoy."),
    etapa: elegir("etapa", ETAPAS),
    plazo: elegir("plazo", PLAZOS),
    presupuesto: elegir("presupuesto", PRESUPUESTOS),
  };
  const enlace = t("enlace", 500);
  if (enlace) {
    const bueno = enlaceSeguro(enlace);
    if (bueno) datos.enlace = bueno;
    else errores.enlace = "Escribe un enlace que empiece por https o déjalo vacío.";
  }
  const whatsapp = t("whatsapp", 40);
  if (whatsapp) datos.whatsapp = whatsapp;
  const empresa = t("empresa", 160);
  if (empresa) datos.empresa = empresa;
  if (f.get("autorizo") !== "on") errores.autorizo = "Marca la casilla para que podamos escribirte.";
  return { nombre, correo, datos, errores, bien: Object.keys(errores).length === 0 };
};

export const leerReto = (f: Campos) => {
  const errores: Errores = {};
  const t = (n: string, max: number) => String(f.get(n) ?? "").trim().slice(0, max);
  const pedir = (n: string, max: number, falta: string) => {
    const v = t(n, max);
    if (!v) errores[n] = falta;
    return v;
  };
  const nombre = pedir("nombre", 80, "Escribe tu nombre.");
  const correo = t("correo", 160).toLowerCase();
  if (!esCorreo(correo)) errores.correo = "Escribe un correo válido.";
  const datos: DatosReto = {
    tipo: "reto",
    titulo: pedir("titulo", 120, "Escribe tu idea en una frase."),
    problema: pedir("problema", 800, "Cuéntanos qué problema resuelve."),
    quien: pedir("quien", 200, "Cuéntanos a quién le duele."),
    venta: pedir("venta", 500, "Cuéntanos cómo la venderías."),
    pago: pedir("pago", 120, "Dinos cuánto crees que pagaría un cliente."),
    whatsapp: t("whatsapp", 40),
  };
  if (datos.whatsapp.replace(/\D/g, "").length < 7) errores.whatsapp = "Escribe tu número de WhatsApp.";
  if (f.get("autorizo") !== "on") errores.autorizo = "Marca la casilla para que podamos escribirte.";
  return { nombre, correo, datos, errores, bien: Object.keys(errores).length === 0 };
};

export const hayIdeas = async (db: Db) => (await db`select to_regclass('ideas_proyecto') is not null as hay`)[0]?.hay === true;

export const guardarIdea = async (db: Db, i: { nombre: string; correo: string; datos: Datos }): Promise<string> => {
  const [f] = await db`insert into ideas_proyecto (nombre, correo, datos)
    values (${i.nombre}, ${i.correo}, ${JSON.stringify(i.datos)}::jsonb) returning id`;
  return f.id as string;
};

export const listarIdeas = async (db: Db): Promise<Idea[]> =>
  (await db`select id, estado, nombre, correo, datos, prototipo_url, created_at from ideas_proyecto
    order by created_at desc limit 200`).map((f: any) => ({ ...f, datos: typeof f.datos === "string" ? JSON.parse(f.datos) : f.datos }));

export const contarNuevas = async (db: Db): Promise<number> =>
  Number((await db`select count(*) as n from ideas_proyecto where estado = 'nueva'`)[0]?.n ?? 0);

/** aprobar, rechazar, volver a revisar o guardar el prototipo. Devuelve false si el paso no aplica. */
export const revisarIdea = async (db: Db, id: string, accion: string, enlace = ""): Promise<boolean> => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return false;
  if (accion === "aprobar" || accion === "rechazar") {
    const estado = accion === "aprobar" ? "aprobada" : "rechazada";
    return (await db`update ideas_proyecto set estado = ${estado}, updated_at = now() where id = ${id} and estado = 'nueva' returning id`).length > 0;
  }
  if (accion === "volver") {
    return (await db`update ideas_proyecto set estado = 'nueva', prototipo_url = null, updated_at = now() where id = ${id} and estado <> 'nueva' returning id`).length > 0;
  }
  if (accion === "prototipo") {
    const url = enlaceSeguro(enlace);
    if (!url) return false;
    return (await db`update ideas_proyecto set estado = 'prototipo', prototipo_url = ${url}, updated_at = now()
      where id = ${id} and estado in ('aprobada', 'prototipo') returning id`).length > 0;
  }
  return false;
};

const primerNombre = (nombre: string) => nombre.trim().split(/\s+/)[0] ?? "";

/** El borrador que Pablo abre en su correo. Él lo cambia y lo envía, o no. */
export const borradorCorreo = (i: Pick<Idea, "estado" | "nombre" | "datos" | "prototipo_url">): { asunto: string; cuerpo: string } | undefined => {
  const saludo = `Hola, ${primerNombre(i.nombre)}.`;
  const asunto = `Tu idea, ${i.datos.titulo}`;
  if (esReto(i.datos) && i.estado === "aprobada") return { asunto, cuerpo: `${saludo}\n\nElegí tu idea del reto y la voy a construir. La vendes tú. De cada venta LuciRMe AI se queda con el 40% y se descuentan las comisiones de la pasarela de pago. Respóndeme y cuadramos cómo seguimos.\n\nPablo` };
  if (esReto(i.datos) && i.estado === "rechazada") return { asunto, cuerpo: `${saludo}\n\nGracias por mandar tu idea al reto. Esta vez no la voy a construir.\n\nPablo` };
  if (i.estado === "aprobada") return { asunto, cuerpo: `${saludo}\n\nRevisé tu idea y quiero armar un primer prototipo. ${PRECIO} Si quieres seguir, respóndeme y te confirmo el valor y cómo pagar.\n\nPablo` };
  if (i.estado === "rechazada") return { asunto, cuerpo: `${saludo}\n\nGracias por contarme tu idea. Por ahora no la voy a construir.\n\nPablo` };
  if (i.estado === "prototipo" && i.prototipo_url) {
    return { asunto, cuerpo: `${saludo}\n\nAquí está el primer prototipo de tu idea.\n${i.prototipo_url}\n\nCuéntame qué cambiarías.\n\nPablo` };
  }
  return undefined;
};

export const enlaceCorreo = (i: Pick<Idea, "estado" | "nombre" | "correo" | "datos" | "prototipo_url">): string | undefined => {
  const b = borradorCorreo(i);
  if (!b || !esCorreo(i.correo)) return undefined;
  return `mailto:${encodeURIComponent(i.correo).replace(/%40/g, "@")}?subject=${encodeURIComponent(b.asunto)}&body=${encodeURIComponent(b.cuerpo)}`;
};

/** Para la vista previa de la revisión. Inventadas, nunca en lucirme.com. */
export const IDEAS_EJEMPLO: Idea[] = [
  {
    id: "00000000-0000-0000-0000-000000000001", estado: "nueva", nombre: "Marta Ejemplo", correo: "marta@ejemplo.com", prototipo_url: null, created_at: "2026-12-23T15:00:00Z",
    datos: { titulo: "Apartar turnos en mi peluquería por WhatsApp", problema: "Pierdo citas porque contesto tarde y a veces cruzo dos personas a la misma hora.", quien: "Mis clientas y las dos personas que atienden conmigo.", hoy: "Un cuaderno y mensajes de WhatsApp.", etapa: "manual", plazo: "mes", presupuesto: "depende" },
  },
  {
    id: "00000000-0000-0000-0000-000000000002", estado: "aprobada", nombre: "Julián Ejemplo", correo: "julian@ejemplo.com", prototipo_url: null, created_at: "2026-12-21T15:00:00Z",
    datos: { titulo: "Tablero de pedidos para una panadería", problema: "No sabemos qué se pidió para mañana hasta que alguien revisa los chats.", quien: "El equipo de horno y el de mostrador.", hoy: "Una hoja de cálculo que se actualiza a mano.", etapa: "manual", plazo: "trimestre", presupuesto: "si", empresa: "Panadería de ejemplo" },
  },
  {
    id: "00000000-0000-0000-0000-000000000003", estado: "nueva", nombre: "Sara Ejemplo", correo: "sara@ejemplo.com", prototipo_url: null, created_at: "2026-12-29T19:00:00Z",
    datos: { tipo: "reto", titulo: "Recordar pagos a clientes de un gimnasio", problema: "Se vencen las mensualidades y nadie cobra a tiempo.", quien: "Dueños de gimnasios de barrio.", venta: "Visitando gimnasios que ya conozco.", pago: "Unos $30.000 al mes.", whatsapp: "300 000 0000" },
  },
];
