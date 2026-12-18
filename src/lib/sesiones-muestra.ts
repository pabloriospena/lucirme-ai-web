// Datos de muestra para revisar el diseño de /sesiones sin cuenta (?muestra=...). Nada de esto es una sesión real:
// títulos genéricos, sin fecha de la primera sesión, porque Pablo todavía no la fija.
import type { Sesion } from "./sesiones.ts";

export const MUESTRAS_SESIONES = ["premium", "sin-premium", "sin-cuenta", "en-vivo", "vacia"] as const;
export type MuestraSesiones = (typeof MUESTRAS_SESIONES)[number];

const hace = (dias: number) => new Date(Date.now() - dias * 86_400_000).toISOString();
const base = { hayEnlace: false, duracionMin: 60, publicada: true, capitulos: [] };

export const sesionesDeMuestra = (m: MuestraSesiones): Sesion[] => {
  if (m === "vacia") return [{ ...base, id: "m0", slug: "muestra-proxima", titulo: "Primera sesión Premium", tipo: "premium" }];
  const pasadas: Sesion[] = [
    {
      ...base, id: "m1", slug: "muestra-informe", titulo: "Un informe semanal con IA en 20 minutos", tema: "Presentar y comunicar", tipo: "premium",
      empiezaAt: hace(6), grabacion: "muestra.mp4",
      resuelto: "Armamos un informe a partir de notas sueltas y dejamos el prompt listo para reusar cada semana.",
      capitulos: [{ segundo: 0, titulo: "El caso" }, { segundo: 1200, titulo: "El prompt" }, { segundo: 2400, titulo: "Preguntas" }],
      recurso: "Eres mi asistente de informes. Con estas notas arma un resumen de 5 puntos...",
    },
    {
      ...base, id: "m2", slug: "muestra-documentos", titulo: "Preguntarle a tus documentos sin perderte", tema: "Estudiar e investigar con tus documentos", tipo: "gratis",
      empiezaAt: hace(13), grabacion: "muestra.mp4",
      resuelto: "Vimos cómo pedir respuestas con la página de donde salen, para poder revisarlas.",
    },
  ];
  const proxima: Sesion = m === "en-vivo"
    ? { ...base, id: "m3", slug: "muestra-en-vivo", titulo: "Sesión Premium de esta semana", tipo: "premium", empiezaAt: new Date(Date.now() - 10 * 60_000).toISOString(), hayEnlace: true }
    : { ...base, id: "m3", slug: "muestra-proxima", titulo: "Próxima sesión Premium", tipo: "premium" };
  return [proxima, ...pasadas];
};

export const quienDeMuestra = (m: MuestraSesiones) => ({
  conSesion: m !== "sin-cuenta",
  premium: m === "premium" || m === "en-vivo" || m === "vacia",
});
