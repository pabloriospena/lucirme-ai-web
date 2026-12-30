// Todo lo que se puede abrir desde /recursos, en una sola lista: guías (caminos y guías sueltas) y herramientas
// (donde se escriben o se suben datos). Sale de los datos de la web; lo que se publique después entra solo.
import { CAMINOS_VISIBLES } from "../data/caminos-con-ejemplos.ts";
import { pasosGratis, urlCamino, type Camino } from "../data/caminos.ts";
import { comoCamino } from "../data/caminos-nuevos-vista.ts";
import { nuevosVisibles, type CaminoNuevo } from "../data/caminos-nuevos.ts";
import { CAMINOS_POR_TEMA, PARA_TODOS } from "../data/ruta-personas.ts";
import { RECURSOS, GUIAS_SUELTAS, type Recurso } from "../data/recursos.ts";
import { LABORATORIOS, labVisible } from "../data/laboratorios.ts";
import { TEMAS } from "../data/temas.ts";
import { soloPremium } from "../data/en-venta.ts";
import { LISTADO_TEMPORADA } from "./temporada/listado.ts";
import type { Buscable } from "./recursos-buscar.ts";

export interface Item extends Buscable {
  /** El slug del camino o la dirección de la página. */
  id: string;
  url: string;
  /** Lo que conviene saber antes de abrirlo. */
  nota: string;
}

export const EMPRESA = "empresa";

/** Las necesidades por las que se filtra, en el orden en que se ven. */
export const NECESIDADES: { clave: string; texto: string }[] = [
  { clave: "presentar", texto: "Presentar" },
  { clave: "estudiar", texto: "Estudiar" },
  { clave: "prompts", texto: "Día a día" },
  { clave: "imagenes", texto: "Imágenes y video" },
  { clave: "carrera", texto: "Carrera" },
  { clave: "producto", texto: "Datos y producto" },
  { clave: "automatizar", texto: "Automatizar" },
  { clave: "crear", texto: "Crear sin programar" },
  { clave: "clientes", texto: "Clientes y negocio" },
  { clave: "cuidarte", texto: "Cuidarte" },
  { clave: EMPRESA, texto: "Para mi empresa" },
];

// Palabras con las que alguien buscaría algo y que no están en su título.
const OTRAS_PALABRAS: Record<string, string> = {
  presentaciones: "diapositivas powerpoint pitch exponer",
  "informacion-y-sintesis": "resumir resumen documentos notebook pdf",
  "carrera-profesional": "cv hoja de vida curriculo curriculum trabajo empleo vacante entrevista",
  evidencia: "entrevistas clientes usuarios",
  automatizar: "repetir make telegram bot",
  "tus-cifras": "numeros ventas excel hoja cuentas gastos informe finanzas",
  reuniones: "actas tareas acuerdos",
  "asistente-documentos": "preguntas pdf bot responder",
  marketing: "publicaciones redes clientes vender campañas",
  "consulta-a-propuesta": "cotizar cotizacion cliente vender",
  "videos-capcut": "reels tiktok",
  "excel-con-ia": "hoja datos tablero tabla formulas",
  "correo-y-agenda": "email gmail calendario bandeja",
  "ingreso-extra": "ganar dinero plata freelance",
  "ingresos-y-egresos": "plata dinero caja gastos cuentas banco finanzas presupuesto",
  "/recursos/cv-con-ia": "curriculo curriculum hoja de vida empleo",
  "/recursos/job-prompt-ai": "empleo trabajo",
  "/recursos/prompteador": "prompt pedir",
  "/recursos/guia-notebooklm": "notebooklm resumir documentos",
  "/comparador-proveedores": "excel compras precios cotizacion",
  "/propuesta-express": "cotizar cotizacion cliente vender",
  "/arriendo-al-dia": "arrendamiento contrato alquiler",
  "/metas": "propositos año nuevo habitos 2027 objetivos diploma",
  "/al-peso": "gastos ingresos plata presupuesto bancolombia finanzas personales",
  ...Object.fromEntries(LISTADO_TEMPORADA.map((p) => [p.url, p.claves])),
};

// Las que no viven en recursos.ts: productos que funcionan solos, colecciones y guías sueltas.
const PRODUCTOS: Item[] = [
  { id: "/comparador-proveedores", url: "/comparador-proveedores", tipo: "h", titulo: "Comparador de proveedores", detalle: "Sube las cotizaciones y compáralas en una tabla.", nota: "Ves una parte gratis. El completo es de pago", claves: "", temas: ["clientes"] },
  { id: "/propuesta-express", url: "/propuesta-express", tipo: "h", titulo: "Propuesta Express", detalle: "De las notas de tu llamada a una propuesta lista para enviar.", nota: "Ves el comienzo gratis. La completa es de pago", claves: "", temas: ["clientes"] },
  { id: "/arriendo-al-dia", url: "/arriendo-al-dia", tipo: "h", titulo: "Arriendo al Día", detalle: "Sube tu contrato y mira fechas, reajuste y carta.", nota: "Tus primeros contratos son gratis", claves: "", temas: ["clientes"] },
  { id: "/metas", url: "/metas", tipo: "h", titulo: "Metas y propósitos del año", detalle: "Define lo que quieres lograr, registra cada avance y gana diplomas.", nota: "Una meta y un propósito son gratis", claves: "", temas: ["cuidarte"] },
  { id: "/al-peso", url: "/al-peso", tipo: "h", titulo: "Al Peso", detalle: "Tus gastos e ingresos del mes en un solo tablero.", nota: "Anotar es gratis. Traer del banco es de pago", claves: "", temas: ["cuidarte"] },
  ...LISTADO_TEMPORADA.map((p): Item => ({ id: p.url, url: p.url, tipo: "h", titulo: p.titulo, detalle: p.detalle, nota: p.venta, claves: "", temas: [p.tema] })),
];

const GUIAS_APARTE: { url: string; titulo: string; detalle: string; tema: string }[] = [
  { url: "/recursos/leer-pdfs", titulo: "", detalle: "Que la IA lea los PDF de una carpeta y diga de dónde sale cada dato.", tema: "estudiar" },
  { url: "/recursos/leer-planos", titulo: "", detalle: "Cantidades, cálculos y contradicciones con su lámina.", tema: "estudiar" },
  { url: "/recursos/capacitar-talentos", titulo: "", detalle: "Los documentos del equipo convertidos en material de inducción.", tema: "estudiar" },
  { url: "/recursos/trabaja-con-tus-documentos", titulo: "Trabaja con tus documentos", detalle: "Guías para que la IA lea tus PDF, planos y documentos de equipo.", tema: "estudiar" },
  { url: "/recursos/asistente-telegram", titulo: "Tu primer asistente en Telegram", detalle: "Un bot que responde con tus datos, sin escribir código.", tema: "automatizar" },
  { url: "/recursos/prompts", titulo: "Prompts listos para copiar", detalle: "Textos probados para pedirle mejor a la IA.", tema: "prompts" },
];

const TEMA_DE_RECURSO: Record<string, string> = Object.fromEntries(
  ["presentar", "estudiar", "prompts", "imagenes", "carrera", "producto"].map((clave, i) => [TEMAS[i], clave]),
);

const esDeEmpresa = (c: CaminoNuevo) => Boolean(c.grupo?.endsWith("de tu empresa"));

const temasDeCamino = (slug: string): string[] => {
  if (PARA_TODOS.includes(slug)) return ["cuidarte"];
  return Object.keys(CAMINOS_POR_TEMA).filter((t) => CAMINOS_POR_TEMA[t].includes(slug));
};

const itemDeCamino = (c: Camino, temas: string[]): Item => ({
  id: c.slug,
  url: urlCamino(c),
  tipo: "g",
  titulo: c.titulo,
  detalle: c.trayecto,
  nota: `${c.pasos.length} pasos, ${pasosGratis(c).length} gratis`,
  claves: [OTRAS_PALABRAS[c.slug] ?? "", ...c.pasos.map((p) => p.titulo)].join(" "),
  temas,
});

const notaDe = (r: Recurso) =>
  r.acceso === "de-pago" ? (r.precio && soloPremium(r.precio) ? "Solo Premium" : "De pago")
    : r.acceso === "gratis-correo" ? "Pide tu correo" : "Gratis";

/** La lista completa: caminos, guías sueltas y herramientas. Se arma en cada visita porque depende de dónde corre. */
export const catalogo = (): Item[] => {
  const nuevos = nuevosVisibles();
  const caminos = [
    ...CAMINOS_VISIBLES.map((c) => itemDeCamino(c, temasDeCamino(c.slug))),
    ...nuevos.map((c) => itemDeCamino(comoCamino(c), [...temasDeCamino(c.slug), ...(esDeEmpresa(c) ? [EMPRESA] : [])])),
  ];
  const temaDeSuCamino = (r: Recurso) => {
    const camino = r.camino ?? CAMINOS_VISIBLES.find((c) => c.pasos.some((p) => p.slug === r.slug || p.url === r.url))?.slug;
    return camino ? temasDeCamino(camino) : [TEMA_DE_RECURSO[r.tema]];
  };
  // Los recursos secundarios son pasos de un camino y los de formato Camino ya entraron arriba.
  const recursos: Item[] = RECURSOS.filter((r) => !r.secundaria && r.formato !== "Camino").map((r) => ({
    id: r.url,
    url: r.url,
    tipo: r.formato === "Herramienta" ? "h" : "g",
    titulo: r.titulo,
    detalle: r.descripcion,
    nota: notaDe(r),
    claves: `${OTRAS_PALABRAS[r.url] ?? ""} ${r.herramienta ?? ""} ${r.area ?? ""}`,
    temas: temaDeSuCamino(r),
  }));
  const laboratorios: Item[] = LABORATORIOS.filter((l) => labVisible(l.slug)).map((l) => ({
    id: `/laboratorios/${l.slug}`,
    url: `/laboratorios/${l.slug}`,
    tipo: "h",
    titulo: l.nombre,
    detalle: l.promesa,
    nota: l.soloPremium ? "Solo Premium" : "Lo básico es gratis con tu cuenta",
    claves: `laboratorio ${l.caminoTitulo}`,
    temas: temasDeCamino(l.camino),
  }));
  const aparte: Item[] = GUIAS_APARTE.map((g) => ({
    id: g.url,
    url: g.url,
    tipo: "g",
    titulo: g.titulo || GUIAS_SUELTAS.find((s) => s.url === g.url)!.titulo,
    detalle: g.detalle,
    nota: "Gratis",
    claves: "",
    temas: [g.tema],
  }));
  const productos = PRODUCTOS.map((p) => ({ ...p, claves: OTRAS_PALABRAS[p.id] ?? "" }));
  return [...productos, ...laboratorios, ...recursos, ...aparte, ...caminos];
};

/** Lo que se propone a quien marca en qué trabaja y todavía no tiene respuestas guardadas. */
export const PARA_TI: Record<string, string[]> = {
  negocio: ["marketing", "ingresos-y-egresos", "/comparador-proveedores"],
  empresa: ["excel-con-ia", "informacion-y-sintesis", "presentaciones"],
  producto: ["product-management", "evidencia", "presentaciones"],
  buscando: ["carrera-profesional", "/laboratorios/encaje-vacante", "certificados-gratis"],
};

/** Las herramientas con acceso en el inicio, en este orden (30 dic 2026). */
export const HERRAMIENTAS_EN_INICIO = ["/metas", "/al-peso", "/nomina-2027", "/propuesta-express", "/arriendo-al-dia", "/comparador-proveedores"];

/** Las herramientas que se ven antes de pedir todas. */
export const HERRAMIENTAS_A_LA_VISTA = ["/comparador-proveedores", "/propuesta-express", "/arriendo-al-dia", "/metas", "/al-peso", ...LISTADO_TEMPORADA.map((p) => p.url), "/recursos/cv-con-ia"];
