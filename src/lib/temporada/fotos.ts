// Fotos en Vercel Blob privado. Nadie llega a una foto por su dirección de Blob: siempre pasa por /api/temporada/foto,
// que comprueba el pedido. Se guardan ya reducidas desde el navegador, sin los datos de ubicación de la cámara.
import { del, get, put } from "@vercel/blob";

export const hayFotos = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
const carpeta = () => (process.env.VERCEL_ENV === "production" ? "temporada" : "temporada-previa");
export const rutaFoto = (pedido: string, nombre: string) => `${carpeta()}/${pedido}/${nombre}.jpg`;

/** Solo JPEG, que es lo que manda el navegador después de reducir. */
export const esJpeg = (b: Uint8Array) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

export const guardarFoto = async (pedido: string, nombre: string, datos: Uint8Array) => {
  await put(rutaFoto(pedido, nombre), Buffer.from(datos), { access: "private", contentType: "image/jpeg", addRandomSuffix: false });
};
export const leerFoto = async (pedido: string, nombre: string) => (await get(rutaFoto(pedido, nombre), { access: "private" }))?.stream ?? undefined;
export const borrarFotos = async (pedido: string, nombres: string[]) => {
  if (nombres.length) await del(nombres.map((n) => rutaFoto(pedido, n)));
};
