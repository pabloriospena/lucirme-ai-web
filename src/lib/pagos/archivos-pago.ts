// Contenido de pago que se entrega como archivo (Pablo, 14 dic 2026: el ebook de PM sale de Hotmart y se cobra en la web).
// El archivo vive en Vercel Blob privado, nunca en este repositorio, que es público. Solo se descarga por /api/descarga
// con un derecho vigente. Mientras el archivo no esté en Blob, la web no ofrece el cobro directo y deja el enlace anterior.
// Se sube a mano desde el panel de Vercel, así que se busca por el comienzo del nombre (ebook-pm…pdf), en la raíz o en
// la carpeta contenido-pago, aunque el panel le agregue un sufijo.
import { list } from "@vercel/blob";
import { hayAlmacen } from "../portal-archivos.ts";

export interface ArchivoPago { titulo: string; prefijo: string; nombre: string; tipo: string }

export const ARCHIVOS_PAGO: Record<string, ArchivoPago> = {
  "ebook-pm": { titulo: "Product Management Sin Bullshit", prefijo: "ebook-pm", nombre: "Product Management Sin Bullshit.pdf", tipo: "application/pdf" },
};

/** Ruta del archivo en Blob, o undefined si todavía no está. */
export const rutaDelArchivo = async (slug: string): Promise<string | undefined> => {
  const a = ARCHIVOS_PAGO[slug];
  if (!a || !hayAlmacen()) return undefined;
  try {
    for (const prefix of [a.prefijo, `contenido-pago/${a.prefijo}`]) {
      const { blobs } = await list({ prefix, limit: 10 });
      const pdf = blobs.filter((b) => b.pathname.toLowerCase().endsWith(".pdf")).sort((x, y) => +new Date(y.uploadedAt) - +new Date(x.uploadedAt))[0];
      if (pdf) return pdf.pathname;
    }
  } catch (e) {
    console.warn("No se pudo buscar el archivo de pago", slug, e);
  }
  return undefined;
};

/** true cuando el archivo ya está en Blob y se puede entregar después de pagar. */
export const archivoListo = async (slug: string) => Boolean(await rutaDelArchivo(slug));
