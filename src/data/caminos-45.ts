// Los caminos que la web puede recomendar y donde guarda avance (Caminos según el perfil, 24 dic 2026).
// Los ocho del inicio y los nuevos publicados. En vista previa entran todos los nuevos.
import { CAMINOS, pasosGratis, type Camino } from "./caminos.ts";
import { CAMINOS_VISIBLES } from "./caminos-con-ejemplos.ts";
import { nuevosVisibles } from "./caminos-nuevos.ts";
import { comoCamino } from "./caminos-nuevos-vista.ts";

export const nuevosComoCaminos = (): Camino[] => nuevosVisibles().map(comoCamino);

/** Los que cuentan avance en Mi cuenta, puntos y logro: los cinco de Paso a paso y los nuevos. */
export const caminosConAvance = (): Camino[] => [...CAMINOS, ...nuevosComoCaminos()];

/** Todos los que puede llevar una ruta. */
export const todosLosCaminos = (): Camino[] => [...CAMINOS_VISIBLES, ...nuevosComoCaminos()];

/** El paso gratis de un camino nuevo con ese slug. Los de Premium no guardan avance ni suman puntos. */
export const pasoGratisNuevo = (slug: string) => nuevosComoCaminos().flatMap(pasosGratis).find((p) => p.slug === slug);
