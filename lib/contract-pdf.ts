import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

function latin(value: string) {
  return value.normalize("NFKD").replace(/[^\x20-\x7E]/g, "").trim();
}

export async function stampSignature(pdfBytes: Uint8Array, pngBytes: Uint8Array, signer: string, when: string) {
  const pdf = await PDFDocument.load(pdfBytes);
  const page = pdf.addPage([595.28, 841.89]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const image = await pdf.embedPng(pngBytes);
  const ink = rgb(0.16, 0.13, 0.1);
  page.drawText("Tanda tangan rumah sakit", { x: 48, y: 760, size: 16, font, color: ink });
  const who = latin(signer);
  if (who) page.drawText(who, { x: 48, y: 728, size: 12, font, color: ink });
  const dated = latin(when);
  if (dated) page.drawText(dated, { x: 48, y: 708, size: 11, font, color: ink });
  const width = Math.min(240, image.width);
  const height = (image.height / image.width) * width;
  page.drawImage(image, { x: 48, y: 680 - height, width, height });
  return Buffer.from(await pdf.save({ useObjectStreams: true }));
}
