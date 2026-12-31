// A dónde se manda a pagar. Todo sale de variables de entorno: sin ellas no aparece ningún botón.
// Los precios no van en el repositorio. Viven en Reglas sección 3 y, para firmar el cobro, en WOMPI_PRECIOS.
//   Wompi (pesos): WOMPI_LLAVE_PUBLICA, WOMPI_SECRETO_INTEGRIDAD y WOMPI_PRECIOS {"slug": centavos}.
//   WOMPI_PRECIOS_NUEVOS, con la misma forma, manda sobre WOMPI_PRECIOS para los slugs que trae (precios del 22 dic 2026).
//   Polar (fuera de Colombia): POLAR_ENLACES {"slug": "enlace de checkout"}.
import { createHash, randomBytes } from "node:crypto";
import { referenciaDe } from "./wompi.ts";
import { PRODUCTOS } from "./productos.ts";

/** En true desde el 9 dic 2026: la compra de prueba en el sandbox de Polar llegó y quedó guardada. En vista previa no hace falta. */
export const COBRO_DIRECTO_ACTIVO = true;

export type IdCobro = "wompi" | "polar";
export interface OpcionCobro { id: IdCobro; etiqueta: string }

const env = (nombre: string) => (process.env[nombre] || "").trim();
const mapa = (nombre: string): Record<string, unknown> => {
  try { const m = JSON.parse(env(nombre) || "{}"); return m && typeof m === "object" ? m : {}; } catch { return {}; }
};
const centavos = (slug: string) => {
  const m = { ...mapa("WOMPI_PRECIOS"), ...mapa("WOMPI_PRECIOS_NUEVOS") };
  const v = Object.hasOwn(m, slug) ? m[slug] : 0;
  return Number.isInteger(v) && (v as number) > 0 ? (v as number) : 0;
};
/** El precio en pesos con el que se firma el cobro de ese contenido, o 0 si no está cargado. Para mostrarlo tal cual se cobra. */
export const pesosDeCobro = (slug: string) => centavos(slug) / 100;
const enlacePolar = (slug: string) => {
  const m = mapa("POLAR_ENLACES");
  const v = Object.hasOwn(m, slug) ? String(m[slug]) : "";
  return /^https:\/\/((sandbox|buy|sandbox-api|api)\.)?polar\.sh\//.test(v) ? v : "";
};

export const opcionesDeCobro = (slug: string): OpcionCobro[] => {
  const opciones: OpcionCobro[] = [];
  if (env("WOMPI_LLAVE_PUBLICA") && env("WOMPI_SECRETO_INTEGRIDAD") && centavos(slug)) opciones.push({ id: "wompi", etiqueta: "Pagar en pesos con Wompi" });
  // Sin el id del producto de Polar en productos.ts el pago se cobraría y no abriría nada.
  if (enlacePolar(slug) && Object.values(PRODUCTOS.polar).some((x) => x.slug === slug)) opciones.push({ id: "polar", etiqueta: "Pagar desde otro país con Polar" });
  return opciones;
};

/** Dirección de pago ya armada, o null si ese proveedor no está listo para ese contenido. */
export const urlDeCobro = (id: string, slug: string, email: string, volver: string): string | null => {
  if (!opcionesDeCobro(slug).some((o) => o.id === id)) return null;
  if (id === "polar") {
    const u = new URL(enlacePolar(slug));
    u.searchParams.set("customer_email", email);
    return u.href;
  }
  const referencia = referenciaDe(slug, randomBytes(8).toString("hex"));
  const monto = String(centavos(slug));
  // Firma de integridad: referencia + monto + moneda + secreto.
  // https://docs.wompi.co/docs/colombia/widget-checkout-web/ (leído el 7 dic 2026).
  const firma = createHash("sha256").update(`${referencia}${monto}COP${env("WOMPI_SECRETO_INTEGRIDAD")}`).digest("hex");
  const u = new URL("https://checkout.wompi.co/p/");
  u.searchParams.set("public-key", env("WOMPI_LLAVE_PUBLICA"));
  u.searchParams.set("currency", "COP");
  u.searchParams.set("amount-in-cents", monto);
  u.searchParams.set("reference", referencia);
  u.searchParams.set("signature:integrity", firma);
  u.searchParams.set("redirect-url", volver);
  u.searchParams.set("customer-data:email", email);
  return u.href;
};
