// Archivos que sube quien pide un comparativo: se reconoce el tipo por su contenido, no por el nombre,
// y se saca el texto por página. Las fotos no tienen texto aquí, las lee la IA directamente.
import JSZip from "jszip";
import { extractText, getDocumentProxy } from "unpdf";
import * as XLSX from "xlsx";

export type Tipo = "pdf" | "word" | "excel" | "foto";
export interface Archivo { nombre: string; bytes: Uint8Array }
export interface ArchivoLeido extends Archivo { tipo: Tipo; mime: string; paginas: string[] }

export const MIN_ARCHIVOS = 2;
export const MAX_ARCHIVOS = 4;
// Vercel no recibe peticiones de más de 4,5 MB.
export const MAX_BYTES = 4 * 1024 * 1024;
const MAX_PAGINAS = 30;
const MAX_TEXTO_DESCOMPRIMIDO = 8 * 1024 * 1024;

export class ErrorLectura extends Error {}

const empieza = (b: Uint8Array, firma: number[], desde = 0) => firma.every((v, i) => b[desde + i] === v);
const ZIP = [0x50, 0x4b, 0x03, 0x04];

export const tipoDe = async (b: Uint8Array): Promise<{ tipo: Tipo; mime: string; zip?: JSZip } | null> => {
  if (empieza(b, [0x25, 0x50, 0x44, 0x46])) return { tipo: "pdf", mime: "application/pdf" };
  if (empieza(b, [0xff, 0xd8, 0xff])) return { tipo: "foto", mime: "image/jpeg" };
  if (empieza(b, [0x89, 0x50, 0x4e, 0x47])) return { tipo: "foto", mime: "image/png" };
  if (empieza(b, [0x52, 0x49, 0x46, 0x46]) && empieza(b, [0x57, 0x45, 0x42, 0x50], 8)) return { tipo: "foto", mime: "image/webp" };
  if (empieza(b, [0xd0, 0xcf, 0x11, 0xe0])) return { tipo: "excel", mime: "application/vnd.ms-excel" };
  if (empieza(b, ZIP)) {
    const zip = await JSZip.loadAsync(b).catch(() => null);
    if (zip?.file("word/document.xml")) return { tipo: "word", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", zip };
    if (zip?.file("xl/workbook.xml")) return { tipo: "excel", mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", zip };
  }
  return null;
};

const ENTIDADES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&apos;": "'" };
const textoDeWord = (xml: string) =>
  xml
    .replace(/<\/w:p>/g, "\n")
    .replace(/<w:tab\b[^>]*\/>|<\/w:tc>/g, "\t")
    .replace(/<w:br\b[^>]*\/>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&(amp|lt|gt|quot|apos);/g, (e) => ENTIDADES[e]);

/** Un archivo comprimido pequeño puede abrirse en cientos de MB. Se mira el tamaño declarado antes de abrirlo. */
const revisarTamano = (zip: JSZip) => {
  let total = 0;
  for (const f of Object.values(zip.files)) total += (f as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0;
  if (total > MAX_TEXTO_DESCOMPRIMIDO * 4) throw new ErrorLectura("Uno de los archivos es demasiado grande para leerlo.");
};

export const paginasDe = async (bytes: Uint8Array, tipo: Tipo, zip?: JSZip): Promise<string[]> => {
  if (tipo === "foto") return [];
  if (zip) revisarTamano(zip);
  if (tipo === "pdf") {
    const pdf = await getDocumentProxy(bytes.slice());
    if (pdf.numPages > MAX_PAGINAS) throw new ErrorLectura(`Cada archivo puede tener hasta ${MAX_PAGINAS} páginas.`);
    const { text } = await extractText(pdf, { mergePages: false });
    return text;
  }
  if (tipo === "word") return [textoDeWord(await zip!.file("word/document.xml")!.async("string"))];
  const libro = XLSX.read(bytes, { type: "array" });
  return libro.SheetNames.slice(0, MAX_PAGINAS).map((n) => XLSX.utils.sheet_to_csv(libro.Sheets[n], { FS: "\t", blankrows: false }));
};

/** Valida cantidad, tamaño y tipo, y saca el texto de cada archivo. */
export const leerArchivos = async (archivos: Archivo[]): Promise<ArchivoLeido[]> => {
  if (archivos.length < MIN_ARCHIVOS || archivos.length > MAX_ARCHIVOS) throw new ErrorLectura(`Sube de ${MIN_ARCHIVOS} a ${MAX_ARCHIVOS} cotizaciones.`);
  if (archivos.reduce((t, a) => t + a.bytes.length, 0) > MAX_BYTES) throw new ErrorLectura("Entre todas, las cotizaciones pueden pesar hasta 4 MB.");
  const leidos: ArchivoLeido[] = [];
  for (const a of archivos) {
    const t = await tipoDe(a.bytes);
    if (!t) throw new ErrorLectura(`No podemos leer ${a.nombre}. Sirven PDF, Word, Excel o una foto.`);
    let paginas: string[];
    try {
      paginas = await paginasDe(a.bytes, t.tipo, t.zip);
    } catch (e) {
      if (e instanceof ErrorLectura) throw e;
      throw new ErrorLectura(`No pudimos abrir ${a.nombre}. Revisa que no tenga contraseña.`);
    }
    leidos.push({ ...a, tipo: t.tipo, mime: t.mime, paginas });
  }
  return leidos;
};

/** true cuando no hay texto que leer, como en una foto o un PDF escaneado. */
export const sinTexto = (a: ArchivoLeido) => a.paginas.join("").replace(/\s+/g, "").length < 40;
