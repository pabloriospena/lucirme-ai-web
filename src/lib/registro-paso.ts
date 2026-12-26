// Desde el Paso 2, los pasos gratis de un camino piden cuenta (growth, 24 dic 2026). El primero se lee sin cuenta.
// Los de Premium no cambian: su vista sin Premium sigue abierta. El Camino Evidencia no tiene pasos gratis después del 1.
import { caminoNuevoPorSlug, publicadoNuevo } from "../data/caminos-nuevos.ts";
import { pasoWeb } from "../data/web-camino.ts";

const ANTERIORES = ["presentaciones", "informacion-y-sintesis", "imagenes-y-videos", "carrera-profesional"];
// En Claude y Product los pasos gratis llegan hasta paso-4. Las guías que cuelgan de un paso van con su paso.
// Product numera en pantalla desde 1 en paso-0, así que paso-1 ya es su Paso 2.
const RUTAS = /^\/ruta-(claude\/paso-[2-4]|product\/paso-[1-4](\/.+)?)$/;

export const pideCuenta = (pathname: string): boolean => {
  if (RUTAS.test(pathname)) return true;
  const web = /^\/ruta-web\/paso-(\d)$/.exec(pathname);
  if (web) {
    const paso = pasoWeb(Number(web[1]));
    return Boolean(paso) && paso!.numero >= 2 && !paso!.soloPremium;
  }
  const m = /^\/camino\/([a-z0-9-]+)\/paso-(\d)$/.exec(pathname);
  if (!m) return false;
  const [, slug, n] = m;
  if (ANTERIORES.includes(slug)) return Number(n) >= 2;
  const camino = caminoNuevoPorSlug(slug);
  // Lo que aún no se publica solo existe en vista previa, y allí se revisa entero sin cuenta.
  if (!camino || !publicadoNuevo(slug)) return false;
  const paso = camino.pasos.find((p) => p.numero === Number(n));
  return Boolean(paso) && paso!.numero >= 2 && !paso!.soloPremium;
};

/** A dónde va quien no tiene sesión. Vuelve al mismo paso al registrarse. */
export const urlRegistro = (vuelta: string) => `/v2/entrar?crear=1&seguir=1&redirect_url=${encodeURIComponent(vuelta)}`;
