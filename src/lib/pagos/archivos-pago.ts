// Contenido de pago que se entrega como archivo (Pablo, 14 dic 2026: el ebook de PM sale de Hotmart y se cobra en la web).
// El archivo vive en Vercel Blob privado, nunca en este repositorio, que es público. Solo se descarga por /api/descarga
// con un derecho vigente. Mientras el archivo no esté en Blob, la web no ofrece el cobro directo y deja el enlace anterior.
import { head } from "@vercel/blob";
import { hayAlmacen } from "../portal-archivos.ts";

export interface ArchivoPago { titulo: string; ruta: string; nombre: string; tipo: string }

export const ARCHIVOS_PAGO: Record<string, ArchivoPago> = {
  "ebook-pm": { titulo: "Product Management Sin Bullshit", ruta: "contenido-pago/ebook-pm.pdf", nombre: "Product Management Sin Bullshit.pdf", tipo: "application/pdf" },
};

/** true cuando el archivo ya está en Blob y se puede entregar después de pagar. */
export const archivoListo = async (slug: string) => {
  const a = ARCHIVOS_PAGO[slug];
  if (!a || !hayAlmacen()) return false;
  try { return Boolean(await head(a.ruta)); } catch { return false; }
};
