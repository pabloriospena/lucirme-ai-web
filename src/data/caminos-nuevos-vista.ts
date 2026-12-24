// Un camino nuevo en la forma que pinta VistaCamino.
import type { Camino, PasoCamino } from "./caminos.ts";
import { urlPasoNuevo, type CaminoNuevo } from "./caminos-nuevos.ts";

export const comoCamino = (c: CaminoNuevo): Camino => ({
  slug: c.slug,
  titulo: c.titulo,
  trayecto: c.trayecto,
  enfoque: c.enfoque,
  pasos: c.pasos.map((p): PasoCamino => ({
    slug: p.slug,
    tipo: "Guía",
    titulo: p.titulo,
    descripcion: p.lograr,
    url: urlPasoNuevo(c.slug, p.numero),
    acceso: p.soloPremium ? "de-pago" : "gratis",
    soloPremium: p.soloPremium,
  })),
});
