// Fotos, logo y captura de la historia que sube un impulsor. En Vercel Blob privado: solo Pablo las ve, por
// /api/impulsor-foto. Se guardan ya reducidas desde el navegador, sin los datos de ubicación de la cámara. Se borran al
// retirar la ficha y al borrar la cuenta.
import { del, get, put } from "@vercel/blob";

export const hayAlmacen = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
const carpeta = () => (process.env.VERCEL_ENV === "production" ? "impulsores" : "impulsores-previa");
const ruta = (id: string, n: number | "captura") => `${carpeta()}/${id}/${n}.jpg`;

export const guardarFotoImpulsor = async (id: string, n: number | "captura", datos: Uint8Array) => {
  await put(ruta(id, n), Buffer.from(datos), { access: "private", contentType: "image/jpeg", addRandomSuffix: false, allowOverwrite: true });
};
export const leerFotoImpulsor = async (id: string, n: number | "captura") => (await get(ruta(id, n), { access: "private" }))?.stream ?? undefined;
export const borrarFotosImpulsor = async (id: string, cuantas: number, captura = false) => {
  const nombres: (number | "captura")[] = [...Array.from({ length: cuantas }, (_, n) => n), ...(captura ? (["captura"] as const) : [])];
  if (nombres.length > 0 && hayAlmacen()) await del(nombres.map((n) => ruta(id, n)));
};
