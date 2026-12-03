// Ruta Web (nombre provisional): crear páginas web con Google AI Studio, GitHub y Vercel.
// Fuente: Notion, página Ruta Web (Productos y funnel, 2 dic 2026). Esa página es documentación interna de producto,
// no contenido para publicar. Por eso aquí solo van los títulos provisionales de los pasos y todo sale como Próximamente.
//
// Sin precio, sin fecha y sin decir que ya existen guías o kits (decisión de Productos y funnel y de Pablo, 2 dic 2026).
// Ruta 100% separada de la Ruta Claude: no se menciona Claude aquí (Pablo, 2 dic 2026).
// No se usa la experiencia de alumnos de clase ni se cuentan casos hasta que Pablo apruebe el texto final.
// Nombre final, promesa, primer recurso y su tema principal siguen por definir.

export interface PasoRutaWeb {
  numero: number;
  titulo: string;
}

// Orden provisional, tomado del método que Pablo explicó en clase. No hay descripción hasta que Pablo apruebe el contenido.
export const PASOS_RUTA_WEB: PasoRutaWeb[] = [
  { numero: 1, titulo: "Tus cuentas de GitHub y Vercel" },
  { numero: 2, titulo: "Tu primera página con Google AI Studio" },
  { numero: 3, titulo: "Guardar tu código en GitHub" },
  { numero: 4, titulo: "Publicar tu página con Vercel" },
  { numero: 5, titulo: "Qué hacer cuando sale un error" },
  { numero: 6, titulo: "Cambiar tu página y volver a publicarla" },
];

// Segmentos de la lista de espera. Los tres públicos que Pablo definió el 2 dic 2026. Nombres por confirmar con Pablo.
export const SEGMENTOS_RUTA_WEB = ["Emprendedor", "Portafolio web", "PM"] as const;
export type SegmentoRutaWeb = (typeof SEGMENTOS_RUTA_WEB)[number];
