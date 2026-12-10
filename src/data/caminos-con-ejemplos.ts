// Datos de los caminos con ejemplos (Claude y Evidencia) y del Camino Web. Desde el 7 dic 2026 (E5, E11) Claude y Evidencia
// tienen su propia vista. Desde el 10 dic 2026 se escriben camino, no ruta. Todas conservan sus direcciones.
// No entran en CAMINOS para no cambiar el progreso por camino ni el índice del chat. Sí se muestran en el inicio y en
// Sigue con otro camino, con CAMINOS_VISIBLES (Pablo, 10 dic 2026).
import { CAMINOS, type Camino, type PasoCamino } from "./caminos.ts";
import { RUTA_CLAUDE_DATA } from "./ruta-claude.ts";
import { RUTA_EVIDENCIA_DATA } from "./ruta-evidencia";
import { PASOS_RUTA_WEB } from "./ruta-web.ts";
import { ofertaDe, SLUG_PASOS_5_A_7_CLAUDE, SLUG_KIT_EVIDENCIA } from "./oferta-caminos.ts";
import { PASO_CON_PLAN_DE_CLAUDE } from "./ruta-claude.ts";

const pendiente = (acceso: "gratis" | "pago") => (acceso === "pago" ? "Será de pago." : "Estamos preparando este paso.");

export const CAMINO_CLAUDE: Camino = {
  slug: "claude",
  titulo: "Claude",
  url: "/ruta-claude",
  trayecto: "De tu primera conversación a trabajar con tus documentos",
  enfoque: "Aprende a trabajar con Claude desde cero, sobre lo que ya tienes y con respuestas que puedes comprobar.",
  base: 0,
  pasos: RUTA_CLAUDE_DATA.map((p): PasoCamino => ({
    slug: p.slug,
    tipo: p.etiqueta,
    titulo: p.titulo,
    descripcion: p.descripcion ?? pendiente(p.acceso),
    url: p.href,
    acceso: p.acceso === "pago" ? "de-pago" : "gratis",
    // Los pasos de pago no se abren aquí. Solo llevan su vista previa.
    proximamente: false,
    etiqueta: p.acceso === "pago" ? `De pago, ${ofertaDe(SLUG_PASOS_5_A_7_CLAUDE)} por los tres` : "Gratis",
    nota: p.numero === PASO_CON_PLAN_DE_CLAUDE ? `Paso ${PASO_CON_PLAN_DE_CLAUDE}. Pide un plan de pago de Claude.` : undefined,
    vistaPrevia: p.estado === "vista-previa" ? p.href : undefined,
  })),
};

export const CAMINO_EVIDENCIA: Camino = {
  slug: "evidencia",
  titulo: "Evidencia",
  url: "/ruta-evidencia",
  trayecto: "De tus entrevistas a una decisión con citas",
  enfoque: "Claude trae tus transcripciones, las organiza donde ya trabajas y te dice qué hallazgo tiene cita y cuál es hipótesis.",
  base: 0,
  pasos: RUTA_EVIDENCIA_DATA.map((p): PasoCamino => ({
    slug: `ruta-evidencia-paso-${Number(p.numero)}`,
    tipo: p.subtituloCategoria,
    titulo: p.titulo.replace(/^Paso \d+\.\s*/, ""),
    descripcion: p.descripcion,
    url: p.href ?? "",
    acceso: p.acceso === "pago" ? "de-pago" : "gratis",
    proximamente: false,
    etiqueta: p.acceso === "pago" ? `En el Kit de Evidencia, ${ofertaDe(SLUG_KIT_EVIDENCIA)}` : "Gratis",
    vistaPrevia: p.acceso === "pago" ? p.href : undefined,
  })),
};

export const CAMINO_WEB: Camino = {
  slug: "web",
  titulo: "Web",
  trayecto: "De una idea a una página publicada",
  enfoque: "Crea tu propia página web con Google AI Studio, GitHub y Vercel. Todavía no está abierto.",
  pasos: PASOS_RUTA_WEB.map((p): PasoCamino => ({
    slug: `ruta-web-paso-${p.numero}`,
    tipo: "Página web",
    titulo: p.titulo,
    descripcion: "Estamos preparando este paso.",
    url: "",
    acceso: "gratis",
    proximamente: true,
  })),
};

// Los siete caminos que se ven en el inicio y en Sigue con otro camino (Pablo, 10 dic 2026). Claude va junto a
// Información y síntesis, y Evidencia junto a Product Management, para que cada camino sugiera uno cercano.
const porSlug = (slug: string) => CAMINOS.find((c) => c.slug === slug)!;
export const CAMINOS_VISIBLES: Camino[] = [
  porSlug("presentaciones"),
  porSlug("informacion-y-sintesis"),
  CAMINO_CLAUDE,
  porSlug("product-management"),
  CAMINO_EVIDENCIA,
  porSlug("carrera-profesional"),
  porSlug("imagenes-y-videos"),
];
