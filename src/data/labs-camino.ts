// Laboratorio práctico de Premium al final de cada camino (Notion, Laboratorios Premium por camino, 24 dic 2026).
// Aquí no va su texto porque este repo es público. Vive en contenido_pago con el slug lab-<camino>.
import { enVistaPrevia } from "./en-venta.ts";
import { CAMINOS_EMPRESA } from "./caminos-empresa.ts";

export const PASOS_LAB = ["Prueba", "Revisa", "Ajusta", "Ponlo en aprietos", "Con lo tuyo"];

/** En el orden de Notion. El siguiente de la lista es el que se sugiere al terminar. */
const ENCENDIDOS = [
  "presentaciones", "informacion-y-sintesis", "claude", "product-management", "evidencia", "carrera-profesional", "imagenes-y-videos", "web",
  "automatizar", "tus-cifras", "ia-con-cuidado", "reuniones", "asistente-documentos", "marketing", "consulta-a-propuesta", "empresa-lista", "primera-herramienta", "preparar-clases",
  "agentes-en-el-celular", "gemini-trabajo", "chatgpt-bien-usado", "claude-duet", "que-ia-usar", "fotos-con-ia", "videos-capcut", "voz-musica-avatar", "disenos-canva",
  "certificados-gratis", "ingreso-extra", "portafolio-ia", "ia-y-tu-cargo", "excel-con-ia", "ingresos-y-egresos", "correo-y-agenda", "escribir-sin-sonar-a-ia",
  "claude-code", "antigravity", "skills", "agentes-desde-cero", "como-funciona-la-ia",
  "que-no-te-enganen", "que-sabe-la-ia-de-ti", "estudiar-para-un-examen", "decisiones-diarias", "que-la-ia-te-recomiende",
];

export const CAMINOS_CON_LAB = [...ENCENDIDOS, ...CAMINOS_EMPRESA.map((c) => c.slug)];

/** Encendidos en producción, con su texto ya cargado en la base. Los del formulario de empresas, con el sí del 26 dic. */
export const LABS_CAMINO_PUBLICADOS: string[] = [...CAMINOS_CON_LAB];

export const labCaminoVisible = (camino: string) =>
  CAMINOS_CON_LAB.includes(camino) && (enVistaPrevia() || LABS_CAMINO_PUBLICADOS.includes(camino));

/** Si /premium puede anunciarlos, porque están todos los de los caminos publicados. */
export const hayLabsDeCamino = () => CAMINOS_CON_LAB.every(labCaminoVisible);

const RUTAS: Record<string, string> = { claude: "/ruta-claude", evidencia: "/ruta-evidencia", web: "/ruta-web", "product-management": "/ruta-product" };
export const urlDelCamino = (camino: string) => RUTAS[camino] ?? `/camino/${camino}`;
export const urlDelLab = (camino: string) => `/laboratorios/camino/${camino}`;
export const siguienteLab = (camino: string) => {
  const lista = CAMINOS_CON_LAB.filter(labCaminoVisible);
  return lista[(lista.indexOf(camino) + 1) % lista.length];
};
