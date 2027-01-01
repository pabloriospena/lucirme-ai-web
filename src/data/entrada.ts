// Los cuatro primeros logros de la entrada. El prompt y la comprobación salen del paso real de cada camino,
// para que lo que se marca hecho aquí sea ese mismo paso y sume sus puntos al crear la cuenta.
import { caminoNuevoPorSlug } from "./caminos-nuevos.ts";
import { PROMPT_CITA, ENTREVISTA_EJEMPLO } from "./evidencia-paso-1.ts";
import { PUNTOS } from "../lib/avance.ts";
import type { Resultado } from "../lib/entrada.ts";

export interface Logro {
  clave: Resultado;
  titulo: string;
  /** Completa "Hoy sales con" y "Ya tienes". */
  sales: string;
  /** Slug del paso, el mismo que se guarda en la cuenta. */
  slug: string;
  paso: string;
  camino: string;
  prompt: { id: string; texto: string; etiquetas?: Record<string, string> };
  comprobacion: string;
  /** Lo que ayuda si la persona no trae algo propio a la mano. */
  archivo?: { texto: string; url: string };
  ejemplo?: string;
  /** Lo que sigue en el mapa. Puntos solo cuando el paso es gratis y de verdad suma. */
  siguiente: { titulo: string; nota: string; url: string };
  /** Premio por completar los pasos gratis del camino, cuando el camino lo tiene. */
  completo?: { url: string; nota: string };
}

const delCamino = (clave: Resultado, slugCamino: string, titulo: string, sales: string): Logro => {
  const camino = caminoNuevoPorSlug(slugCamino)!;
  const [uno, dos] = camino.pasos;
  const prompt = uno.secciones!.find((s) => s.prompt)!.prompt!;
  const archivo = uno.enlaces?.find((e) => e.url.startsWith("/practica/"));
  return {
    clave, titulo, sales, slug: uno.slug!, paso: uno.titulo, camino: camino.titulo, prompt,
    comprobacion: uno.comprobacion!,
    ...(archivo && { archivo }),
    siguiente: { titulo: dos.titulo, nota: `+${PUNTOS.paso} puntos`, url: `/camino/${slugCamino}/paso-2` },
    completo: { url: `/camino/${slugCamino}`, nota: `+${PUNTOS.camino} puntos por sus pasos gratis` },
  };
};

export const LOGROS: Record<Resultado, Logro> = {
  hoja: delCamino("hoja", "excel-con-ia", "Ordenar una hoja de cálculo", "la lista de lo que está mal"),
  evidencia: {
    clave: "evidencia",
    titulo: "Entender a tus clientes",
    sales: "lo que de verdad dijeron",
    slug: "ruta-evidencia-paso-1",
    paso: "La regla de la cita",
    camino: "Evidencia",
    prompt: { id: "evidencia-cita", texto: PROMPT_CITA },
    comprobacion: "Revisa tres hallazgos al azar: dicen lo mismo que la fuente.",
    ejemplo: ENTREVISTA_EJEMPLO.map((l) => `${l.quien}: ${l.texto}`).join("\n"),
    // Los pasos 2 a 4 de este camino son el Kit, de pago.
    siguiente: { titulo: "Conecta tus fuentes", nota: "De pago, con el Kit de Evidencia", url: "/ruta-evidencia/paso-2" },
  },
  idea: delCamino("idea", "antigravity", "Aterrizar una idea de app", "tu idea en una página"),
  decidir: delCamino("decidir", "decisiones-diarias", "Decidir algo que te tiene pensando", "lo que te importa, en orden"),
};
