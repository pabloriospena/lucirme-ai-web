// Camino Claude, Camino Evidencia y Camino Web (antes rutas). Decisión de Pablo, 3 dic 2026: todo se llama camino.
// Conservan sus direcciones (/ruta-claude, /ruta-evidencia, /ruta-web) y usan la misma vista que los demás caminos.
// No entran en CAMINOS para no cambiar el progreso por camino, el inicio ni el índice del chat.
import type { Camino, PasoCamino } from "./caminos.ts";
import { RUTA_CLAUDE_DATA } from "./ruta-claude.ts";
import { RUTA_EVIDENCIA_DATA } from "./ruta-evidencia";
import { RUTA_PRODUCTO_DATA } from "./ruta-product";
import { PASOS_RUTA_WEB } from "./ruta-web.ts";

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

export const CAMINO_PRODUCT: Camino = {
  slug: "product",
  titulo: "Product Management",
  trayecto: "Conecta tus herramientas de producto con IA, paso a paso",
  enfoque: "Un camino por el ciclo de vida de producto, sobre tus procesos reales y no sobre un temario.",
  base: 0,
  pasos: RUTA_PRODUCTO_DATA.map((p): PasoCamino => ({
    slug: `ruta-product-paso-${Number(p.numero)}`,
    tipo: p.subtituloCategoria,
    titulo: p.titulo.replace(/^Paso \d+ · /, ""),
    descripcion: p.descripcion,
    url: `/ruta-product/paso-${Number(p.numero)}`,
    acceso: "gratis",
    proximamente: p.estado !== "disponible" && !p.entrable,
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
