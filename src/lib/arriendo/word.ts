// La carta de reajuste en Word, para editar, imprimir y enviar.
import { Document, Packer, Paragraph, TextRun } from "docx";

export const cartaWord = async (parrafos: string[]): Promise<Buffer> =>
  Packer.toBuffer(
    new Document({
      styles: { default: { document: { run: { font: "Calibri", size: 22 } } } },
      sections: [{ children: parrafos.map((p) => new Paragraph({ spacing: { after: 240 }, children: p.split("\n").map((l, i) => new TextRun({ text: l, break: i ? 1 : 0 })) })) }],
    }),
  );
