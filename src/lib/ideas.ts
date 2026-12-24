// Ideas de proyectos (db/035). El formulario de filtro de /proyectos/nuevo, la revisión de /proyectos/ideas y los
// borradores de correo que Pablo envía desde su propio correo. Desde aquí no sale ningún correo a quien escribe.
import type { Db } from "./cuenta-datos.ts";

export const RUTA_NUEVA_IDEA = "/proyectos/nuevo";
export const RUTA_IDEAS = "/proyectos/ideas";
// Las condiciones siguen en borrador. La página y sus enlaces solo existen fuera de producción.
export const RUTA_CONDICIONES = "/terminos/proyectos";

// Lo que Pablo decidió el 24 dic 2026: cobro directo, sin parte de las ventas. No sumar plazos ni condiciones que él no
// haya dado. No hay cobro en línea, el pago se arregla por correo.
export const PRECIO = "El prototipo cuesta desde $500.000 COP y la mitad se paga al empezar.";
export const ACUERDO = "Enviar tu idea es gratis. Si la aprobamos, el prototipo cuesta desde $500.000 COP y la mitad se paga al empezar.";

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
export interface Idea {
  id: string;
  estado: Estado;
  nombre: string;
  correo: string;
  datos: DatosIdea;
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

export const hayIdeas = async (db: Db) => (await db`select to_regclass('ideas_proyecto') is not null as hay`)[0]?.hay === true;

export const guardarIdea = async (db: Db, i: { nombre: string; correo: string; datos: DatosIdea }): Promise<string> => {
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
];
