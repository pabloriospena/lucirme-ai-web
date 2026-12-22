// LuciRMe Descubre (antes Gana puntos, Notion, Definición · Descubre, 21 dic 2026). Reglas y textos fijos.
// Las preguntas son las que Pablo pidió el 21 dic 2026 por la noche, en lugar de las de la primera propuesta.
// Voz de la web: español neutro, tuteando, sin dos puntos, comillas, paréntesis ni guiones largos.

export const NOMBRE_SECCION = "Descubre";
export const RUTA_DESCUBRE = "/descubre";
export const GANCHO = "Prueba, invita y redime";
export const PUNTOS_POR_PRUEBA = 100;
/** Mínimo de cada respuesta abierta. Estimación inicial, se ajusta con casos reales. */
export const MIN_CARACTERES = 40;
/** Enviar antes de esto, contado desde que toca Probar, deja los puntos en revisión. */
export const MIN_SEGUNDOS = 60;
/** El promedio se muestra desde esta cantidad de notas. */
export const MIN_NOTAS = 5;
/** Las primeras respuestas que ganan puntos. Las demás se reciben sin puntos (Notion, Growth, 21 dic 2026). */
export const CUPO_SUGERIDO = 30;
export const MAX_CARACTERES = 1500;

export const TIPOS_PRUEBA = { tuyo: "De LuciRMe AI", recomendado: "Recomendado por Pablo", patrocinado: "Patrocinado" } as const;
export type TipoPrueba = keyof typeof TIPOS_PRUEBA;

export const PREGUNTA_ANTES = "¿Cuándo fue la última vez que necesitaste esto y cómo lo resolviste?";

export const LOGRADO = { si: "Sí", "a-medias": "A medias", no: "No" } as const;
export const AFECTA = { mucho: "Mucho", poco: "Poco", nada: "Nada" } as const;

export const PREGUNTAS = {
  paraQue: "Con tus palabras, ¿para qué sirve?",
  logrado: "¿Lo lograste?",
  freno: "¿Dónde te frenaste?",
  esperabas: "¿Qué esperabas que pasara y no pasó?",
  afecta: "Si mañana desaparece, ¿cuánto te afectaría?",
  nota: "¿Qué nota le das de 1 a 5?",
  cinco: "¿Qué la haría un 5?",
} as const;

export const AVISO_NOTA = "Quien califica puede recibir puntos, sea buena o mala la nota.";

/** Por dónde entró la persona a la sección. Se pasa en ?desde= y se recuerda un día, para la medición. */
export const LUGARES = ["menu", "inicio", "cuenta", "logro", "recursos", "compartido", "correo"] as const;
export type Lugar = (typeof LUGARES)[number] | "directo";
export const COOKIE_DESDE = "lucirme_desde";

/** El enlace que sale hacia el proyecto, con etiquetas para que su dueño vea ese tráfico en sus métricas. */
export const enlaceDeProyecto = (enlace: string, slug: string) => {
  try {
    const u = new URL(enlace);
    u.searchParams.set("utm_source", "lucirme");
    u.searchParams.set("utm_medium", "descubre");
    u.searchParams.set("utm_campaign", slug);
    return u.href;
  } catch {
    return enlace;
  }
};

export interface Prueba {
  id: string;
  slug: string;
  nombre: string;
  linea: string;
  enlace: string;
  pasos: string[];
  minutos: number;
  puntos: number;
  cupo: number;
  tomados: number;
  cierra: string | null;
  estado: "borrador" | "abierto" | "cerrado";
  tipo: TipoPrueba;
  marca: string | null;
  porQue: string | null;
  comision: boolean;
  preguntas: string[];
  codigo: string | null;
  imagen: string | null;
  notas: number;
  promedio: number | null;
}

// Proyectos de ejemplo. Solo se ven en vista previa y en desarrollo, nunca en lucirme.com, y no guardan nada.
const ejemplo = (p: Partial<Prueba> & Pick<Prueba, "slug" | "nombre" | "linea" | "tipo">): Prueba => ({
  id: p.slug, enlace: "https://lucirme.com/recursos", pasos: [], minutos: 5, puntos: PUNTOS_POR_PRUEBA, cupo: CUPO_SUGERIDO, tomados: 0,
  cierra: null, estado: "abierto", marca: null, porQue: null, comision: false, preguntas: [], codigo: null, imagen: null, notas: 0, promedio: null, ...p,
});

export const PRUEBAS_EJEMPLO: Prueba[] = [
  ejemplo({
    slug: "ejemplo-agenda", nombre: "Agenda de reuniones de ejemplo", tipo: "tuyo",
    linea: "Convierte tus notas sueltas en una agenda con tiempos.",
    pasos: ["Pega las notas de tu próxima reunión.", "Pide la agenda y revisa los tiempos."], minutos: 5, tomados: 12, notas: 7, promedio: 4.3,
  }),
  ejemplo({
    slug: "ejemplo-resumen", nombre: "Resumidor de ejemplo", tipo: "recomendado",
    linea: "Resume un documento largo en una página.",
    porQue: "Lo recomiendo para quien lee informes largos cada semana.",
    pasos: ["Sube un documento que no tenga datos privados.", "Pide un resumen de una página."], minutos: 10, comision: true, tomados: 3, notas: 3, promedio: 4,
  }),
  ejemplo({
    slug: "ejemplo-marca", nombre: "Producto de una marca de ejemplo", tipo: "patrocinado", marca: "Marca de ejemplo",
    linea: "Muestra cómo se ve un proyecto patrocinado.",
    pasos: ["Crea tu primer tablero.", "Copia el código que aparece al terminar."], minutos: 8, codigo: "EJEMPLO", tomados: 1,
    preguntas: ["¿Qué herramienta usas hoy para esto?"],
  }),
];

export const hayEjemplos = () => process.env.VERCEL_ENV !== "production";
