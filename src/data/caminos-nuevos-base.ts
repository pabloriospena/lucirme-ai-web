// Tipos y armado de los caminos nuevos. Lo comparten las dos listas (caminos-nuevos.ts y caminos-demanda.ts).
import type { PasoGuiadoDatos, Seccion } from "./paso-guiado.ts";

export interface Enlace {
  texto: string;
  url: string;
}

export interface PasoNuevo extends PasoGuiadoDatos {
  enlaces?: Enlace[];
}

export interface CaminoNuevo {
  slug: string;
  /** Encabezado bajo el que sale en Recursos. */
  grupo?: string;
  titulo: string;
  trayecto: string;
  enfoque: string;
  paraQuien: string;
  necesitas: string;
  ejemplo: string;
  /** Enlace que acompaña el último paso, cuando el camino lleva a otra parte. */
  cierre?: Enlace;
  pasos: PasoNuevo[];
}

/** Arma los pasos de un camino: numera y da a cada uno su slug. */
export const camino = (datos: Omit<CaminoNuevo, "pasos">, pasos: Omit<PasoNuevo, "numero" | "slug">[]): CaminoNuevo => ({
  ...datos,
  pasos: pasos.map((p, i) => ({ ...p, numero: i + 1, slug: `${datos.slug}-paso-${i + 1}` })),
});

/** Paso de Premium: aquí solo va su adelanto. */
export const premium = (titulo: string, lograr: string, adelanto: string[]) => ({ titulo, lograr, adelanto, soloPremium: true, secciones: [] as Seccion[] });

/** Paso gratis que se abre a todos y cuyo texto vive en contenido_pago. No lleva aviso de Premium. */
export const gratisDeLaBase = (titulo: string, lograr: string) => ({ titulo, lograr, textoEnBase: true, secciones: [] as Seccion[] });
