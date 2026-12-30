// Las rutas de temporada que llevan secretos en la dirección o muestran datos de una persona. El middleware les pone
// las cabeceras: fuera de buscadores, sin caché y sin mandar la dirección completa a terceros.
export const PRODUCTOS_TEMPORADA = ["san-valentin", "dia-de-la-madre", "dia-del-padre", "amigo-secreto", "amigo-secreto-navidad", "kit-campana", "nomina-2027"];
const SECRETA = new RegExp(`^/(${PRODUCTOS_TEMPORADA.join("|")})/(listo|para|sumar|p)(/|$)`);

export const esRutaSecreta = (ruta: string) => SECRETA.test(ruta);
export const cabecerasPrivadas = (headers: Headers) => {
  headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  headers.set("Cache-Control", "private, no-store");
  headers.set("Referrer-Policy", "strict-origin");
};
