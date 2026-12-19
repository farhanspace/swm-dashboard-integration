import { PDFDocument } from "pdf-lib";

const MAX_EDGE = 1600;
const RASTER_AFTER = 400_000;
const MAX_PAGES = 40;

function isPdf(bytes: Uint8Array) {
  return bytes.length > 5 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
}

function prefer(current: Buffer, next: Buffer | null) {
  if (!next || !isPdf(next) || next.length >= current.length) return current;
  return next;
}

async function structural(input: Buffer) {
  const pdf = await PDFDocument.load(input, { updateMetadata: false });
  return Buffer.from(await pdf.save({ useObjectStreams: true }));
}

async function rasterize(input: Buffer) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const { createCanvas } = await import("@napi-rs/canvas");
  const task = pdfjs.getDocument({
    data: new Uint8Array(input),
    disableWorker: true,
    isEvalSupported: false,
    useSystemFonts: true,
  } as Parameters<typeof pdfjs.getDocument>[0]);
  const doc = await task.promise;
  if (doc.numPages < 1 || doc.numPages > MAX_PAGES) {
    await task.destroy();
    throw new Error("page-count");
  }
  const out = await PDFDocument.create();
  for (let index = 1; index <= doc.numPages; index += 1) {
    const page = await doc.getPage(index);
    const base = page.getViewport({ scale: 1 });
    const scale = Math.min(2, MAX_EDGE / Math.max(base.width, base.height));
    const viewport = page.getViewport({ scale });
    const canvas = createCanvas(Math.max(1, Math.ceil(viewport.width)), Math.max(1, Math.ceil(viewport.height)));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({
      canvasContext: ctx as unknown as CanvasRenderingContext2D,
      viewport,
      canvas: canvas as unknown as HTMLCanvasElement,
    }).promise;
    const image = await out.embedJpg(canvas.toBuffer("image/jpeg", 72));
    const sheet = out.addPage([base.width, base.height]);
    sheet.drawImage(image, { x: 0, y: 0, width: base.width, height: base.height });
    page.cleanup();
  }
  await task.destroy();
  return Buffer.from(await out.save({ useObjectStreams: true }));
}

export async function compressPdf(input: Buffer) {
  let best = input;
  try {
    best = prefer(input, await structural(input));
  } catch {
    best = input;
  }
  if (best.length <= RASTER_AFTER) return best;
  try {
    best = prefer(best, await rasterize(input));
  } catch {
    return best;
  }
  return best;
}
