// Con qué número nombra cada camino a sus pasos. Lo usa Sigue donde ibas en /recursos.
import type { Camino, PasoCamino } from "../data/caminos.ts";

/** El número con el que la página del camino llama a ese paso. Claude y Evidencia empiezan en 0.
 *  Product tiene direcciones desde paso-0, pero sus páginas cuentan desde 1. */
export const numeroDePaso = (c: Camino, p: PasoCamino) => {
  if (c.slug === "product-management") return c.pasos.indexOf(p) + 1;
  const enUrl = p.url.match(/\/paso-(\d+)/);
  return enUrl ? Number(enUrl[1]) : c.pasos.indexOf(p) + (c.base ?? 1);
};
