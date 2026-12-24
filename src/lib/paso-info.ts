// Camino, número de paso y si es de pago, a partir de la dirección. Para medir en PostHog.
// El número es el que la persona ve en pantalla (Claude y Evidencia empiezan en 0).
import { CAMINOS } from "../data/caminos.ts";
import { caminoNuevoPorSlug, nuevoVisible } from "../data/caminos-nuevos.ts";
import { pasoWeb } from "../data/web-camino.ts";

export interface DatosPaso { camino: string; paso: number; premium: boolean }

const limpia = (u: string) => u.split("?")[0].replace(/(.)\/+$/, "$1");

// Los pasos de caminos.ts, por dirección. Incluye los que viven en /recursos.
const POR_URL = new Map<string, DatosPaso>();
for (const c of CAMINOS) {
  c.pasos.forEach((p, i) => {
    for (const u of [p.url, p.urlCorta]) {
      if (!u || u.includes("#")) continue;
      POR_URL.set(limpia(u), { camino: c.slug, paso: i + (c.base ?? 1), premium: Boolean(p.soloPremium) || p.acceso === "de-pago" });
    }
  });
}

// Claude y Evidencia tienen sus propias páginas. Desde estos pasos son de pago.
const RUTAS = { claude: { ultimo: 7, pagoDesde: 5 }, evidencia: { ultimo: 4, pagoDesde: 2 } } as const;

export const datosDePaso = (direccion: string): DatosPaso | undefined => {
  const p = limpia(direccion);
  const conocido = POR_URL.get(p);
  if (conocido) return conocido;
  const ruta = /^\/ruta-(claude|evidencia)\/paso-(\d)$/.exec(p);
  if (ruta) {
    const camino = ruta[1] as keyof typeof RUTAS;
    const paso = Number(ruta[2]);
    return paso <= RUTAS[camino].ultimo ? { camino, paso, premium: paso >= RUTAS[camino].pagoDesde } : undefined;
  }
  const web = /^\/ruta-web\/paso-(\d)$/.exec(p);
  if (web) {
    const w = pasoWeb(Number(web[1]));
    return w ? { camino: "web", paso: w.numero, premium: Boolean(w.soloPremium) } : undefined;
  }
  const m = /^\/camino\/([a-z0-9-]+)\/paso-(\d)$/.exec(p);
  if (!m || !nuevoVisible(m[1])) return undefined;
  const nuevo = caminoNuevoPorSlug(m[1]);
  const paso = nuevo?.pasos.find((x) => x.numero === Number(m[2]));
  return paso ? { camino: m[1], paso: paso.numero, premium: Boolean(paso.soloPremium) } : undefined;
};
