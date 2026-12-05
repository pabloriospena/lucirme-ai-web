// Archivos del portal en Vercel Blob privado. Nadie llega a un archivo por su dirección: siempre pasa por el portal.
import { get, put } from "@vercel/blob";
import type { Almacen } from "./portal.ts";

export const hayAlmacen = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);

export const almacen: Almacen = {
  guardar: async (ruta, datos, tipo) => {
    await put(ruta, datos, { access: "private", contentType: tipo, addRandomSuffix: false });
  },
};

export const leerArchivo = async (ruta: string) => (await get(ruta, { access: "private" }))?.stream ?? undefined;
