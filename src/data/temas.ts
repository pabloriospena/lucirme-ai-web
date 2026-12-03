// Los seis temas de lucirme.com (Web LuciRMe v2, Sesión 3, aprobados por Pablo el 2 dic 2026).
// Fuente única: el catálogo de recursos, la banda Prompts y la lista de espera de Clases leen de aquí.
// Cada recurso tiene un solo tema principal, que es el que se mide. Los secundarios son solo etiqueta.
// Tema de Ruta Claude provisional: Pablo la sigue puliendo.

export const TEMAS = [
  "Presentar y comunicar",
  "Estudiar e investigar con tus documentos",
  "Prompts para el día a día",
  "Imágenes y contenido visual",
  "Carrera y empleo",
  "Producto y decisiones con evidencia",
] as const;

export type Tema = (typeof TEMAS)[number];
