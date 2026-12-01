// Contenido de pago que se lee dentro de la web, detrás de la cuenta (decisión de Pablo, 1 dic 2026).
// Un recurso solo muestra las dos salidas (pagar o invitar) y el desbloqueo cuando tiene contenido aquí.
// Mientras no esté en este registro, su página sigue como hoy y no se desbloquea nada.
export interface SeccionPago {
  titulo: string;
  parrafos: string[];
}
export interface ContenidoPago {
  slug: string;
  secciones: SeccionPago[];
}

export const CONTENIDO_PAGO: Record<string, ContenidoPago> = {};

// Contenido de ejemplo para ver la plantilla en /v2/lectura-muestra. No es de ningún producto.
export const CONTENIDO_MUESTRA: ContenidoPago = {
  slug: "muestra",
  secciones: [
    { titulo: "Primera sección de ejemplo", parrafos: ["Este texto es de ejemplo. Aquí va el contenido real de cada guía de pago.", "Cada guía puede tener varias secciones con su título y sus párrafos."] },
    { titulo: "Segunda sección de ejemplo", parrafos: ["Otro párrafo de ejemplo para ver el espaciado y la lectura en el celular."] },
  ],
};
