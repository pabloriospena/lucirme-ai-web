// Datos de las rutas con ejemplos (Claude y Evidencia) y del Camino Web. Desde el 7 dic 2026 (E5, E11) Claude y Evidencia
// se llaman rutas, tienen su propia vista y no suman avance. Todas conservan sus direcciones.
// No entran en CAMINOS para no cambiar el progreso por camino, el inicio ni el índice del chat.
import type { Camino, PasoCamino } from "./caminos.ts";
import { RUTA_CLAUDE_DATA } from "./ruta-claude.ts";
import { RUTA_EVIDENCIA_DATA } from "./ruta-evidencia";
import { PASOS_RUTA_WEB } from "./ruta-web.ts";
import { costoDe } from "../lib/puntos.ts";
import { SLUG_TRAMO_PAGO } from "../lib/tramo-pago.ts";
import { PRECIOS } from "./precios.ts";

// Precio de los Pasos 5 a 7 de Claude, leído de precios.ts y puntos.ts, sin escribirlo a mano.
const notaTramoClaude = `De pago, ${PRECIOS[SLUG_TRAMO_PAGO].valor} USD o ${costoDe(SLUG_TRAMO_PAGO)} puntos por los tres.`;

const pendiente = (acceso: "gratis" | "pago") => (acceso === "pago" ? "Será de pago." : "Estamos preparando este paso.");

export const CAMINO_CLAUDE: Camino = {
  slug: "claude",
  titulo: "Claude",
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
    proximamente: p.estado !== "disponible",
    notaPago: p.acceso === "pago" ? notaTramoClaude : undefined,
  })),
};

export const CAMINO_EVIDENCIA: Camino = {
  slug: "evidencia",
  titulo: "Evidencia",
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
    proximamente: p.estado !== "disponible",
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
