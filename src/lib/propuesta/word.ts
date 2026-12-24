// La propuesta en un documento de Word que la persona puede editar, con su nombre y su logo. Sin marca de LuciRMe.
import { AlignmentType, Document, HeadingLevel, ImageRun, Packer, Paragraph, TextRun } from "docx";
import type { Propuesta } from "./propuesta.ts";

export interface Marca { nombre: string; contacto: string; logo: string }

const LOGO = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/;

/** Limpia la marca. El logo llega como PNG ya reducido por el navegador. */
export const normalizarMarca = (m: any): Marca => {
  const txt = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 160) : "");
  const logo = typeof m?.logo === "string" && m.logo.length <= 300_000 && LOGO.test(m.logo) ? m.logo : "";
  return { nombre: txt(m?.nombre), contacto: txt(m?.contacto), logo };
};

const imagen = (logo: string) => {
  const m = LOGO.exec(logo);
  if (!m) return null;
  const datos = Buffer.from(m[1], "base64");
  // Ancho y alto van en la cabecera IHDR del PNG.
  if (datos.length < 24 || datos.readUInt32BE(12) !== 0x49484452) return null;
  const ancho = datos.readUInt32BE(16), alto = datos.readUInt32BE(20);
  if (!ancho || !alto) return null;
  const escala = Math.min(1, 160 / ancho, 80 / alto);
  return new ImageRun({ type: "png", data: datos, transformation: { width: Math.round(ancho * escala), height: Math.round(alto * escala) } });
};

export const documentoWord = async (p: Propuesta, marca: Marca): Promise<Buffer> => {
  const parrafo = (text: string, extra: object = {}) => new Paragraph({ children: [new TextRun(text)], spacing: { after: 120 }, ...extra });
  const titulo = (text: string) => new Paragraph({ text, heading: HeadingLevel.HEADING_2, spacing: { before: 240, after: 120 } });
  const vinetas = (items: string[]) => items.map((t) => new Paragraph({ text: t, bullet: { level: 0 } }));
  const logo = imagen(marca.logo);
  const hijos: Paragraph[] = [];
  if (logo) hijos.push(new Paragraph({ children: [logo], alignment: AlignmentType.LEFT }));
  if (marca.nombre) hijos.push(new Paragraph({ children: [new TextRun({ text: marca.nombre, bold: true })] }));
  if (marca.contacto) hijos.push(parrafo(marca.contacto));
  hijos.push(new Paragraph({ text: p.titulo, heading: HeadingLevel.HEADING_1, spacing: { before: 240, after: 120 } }));
  if (p.cliente) hijos.push(parrafo(`Para ${p.cliente}`));
  if (p.resumen) hijos.push(parrafo(p.resumen));
  hijos.push(titulo("Incluye"), ...vinetas(p.incluye));
  if (p.no_incluye.length) hijos.push(titulo("No incluye"), ...vinetas(p.no_incluye));
  if (p.cronograma.length) hijos.push(titulo("Cronograma"), ...vinetas(p.cronograma.map((c) => [c.etapa, c.que].filter(Boolean).join(". "))));
  hijos.push(titulo("Inversión"), parrafo(p.valor));
  if (p.condiciones) hijos.push(parrafo(p.condiciones));
  // Lo que falta confirmar y el mensaje son notas para quien envía, no van en el documento del cliente.
  return Packer.toBuffer(new Document({ creator: marca.nombre || "Propuesta", title: p.titulo, sections: [{ children: hijos }] }));
};
