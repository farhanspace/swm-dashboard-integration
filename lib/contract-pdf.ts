import { PDFDocument, StandardFonts, rgb, type PDFPage } from "pdf-lib";

function latin(value: string) {
  return value.normalize("NFKD").replace(/[^\x20-\x7E]/g, "").trim();
}

type Box = { x: number; y: number; width: number; height: number };
type Matrix = [number, number, number, number, number, number];

function multiply(left: Matrix, right: Matrix): Matrix {
  return [
    left[0] * right[0] + left[2] * right[1],
    left[1] * right[0] + left[3] * right[1],
    left[0] * right[2] + left[2] * right[3],
    left[1] * right[2] + left[3] * right[3],
    left[0] * right[4] + left[2] * right[5] + left[4],
    left[1] * right[4] + left[3] * right[5] + left[5],
  ];
}

function apply(matrix: Matrix, x: number, y: number) {
  return { x: matrix[0] * x + matrix[2] * y + matrix[4], y: matrix[1] * x + matrix[3] * y + matrix[5] };
}

function overlaps(a: Box, b: Box) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function boxFromCorners(corners: { x: number; y: number }[]): Box {
  const xs = corners.map((corner) => corner.x);
  const ys = corners.map((corner) => corner.y);
  return {
    x: Math.min(...xs),
    y: Math.min(...ys),
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys),
  };
}

function pageBackdrop(box: Box, width: number, height: number) {
  return box.width >= width * 0.96 && box.height >= height * 0.96;
}

function ensurePdfjsDom() {
  const scope = globalThis as typeof globalThis & { DOMMatrix?: typeof DOMMatrix; Path2D?: typeof Path2D };
  if (!scope.DOMMatrix) {
    scope.DOMMatrix = class {
      a = 1;
      b = 0;
      c = 0;
      d = 1;
      e = 0;
      f = 0;
      constructor(init?: number[] | { a: number; b: number; c: number; d: number; e: number; f: number }) {
        if (Array.isArray(init) && init.length >= 6) this.assign(init);
        else if (init && !Array.isArray(init)) this.assign([init.a, init.b, init.c, init.d, init.e, init.f]);
      }
      assign(matrix: number[]) {
        this.a = matrix[0];
        this.b = matrix[1];
        this.c = matrix[2];
        this.d = matrix[3];
        this.e = matrix[4];
        this.f = matrix[5];
        return this;
      }
      multiplySelf(other: { a: number; b: number; c: number; d: number; e: number; f: number }) {
        return this.assign([
          this.a * other.a + this.c * other.b,
          this.b * other.a + this.d * other.b,
          this.a * other.c + this.c * other.d,
          this.b * other.c + this.d * other.d,
          this.a * other.e + this.c * other.f + this.e,
          this.b * other.e + this.d * other.f + this.f,
        ]);
      }
      multiply(other: { a: number; b: number; c: number; d: number; e: number; f: number }) {
        return new DOMMatrix([this.a, this.b, this.c, this.d, this.e, this.f]).multiplySelf(other);
      }
      translate(x: number, y: number) {
        return this.multiply({ a: 1, b: 0, c: 0, d: 1, e: x, f: y });
      }
      scale(x: number, y = x) {
        return this.multiply({ a: x, b: 0, c: 0, d: y, e: 0, f: 0 });
      }
      inverse() {
        const det = this.a * this.d - this.b * this.c;
        if (!det) return new DOMMatrix();
        return new DOMMatrix([
          this.d / det,
          -this.b / det,
          -this.c / det,
          this.a / det,
          (this.c * this.f - this.d * this.e) / det,
          (this.b * this.e - this.a * this.f) / det,
        ]);
      }
      transformPoint(point: { x?: number; y?: number }) {
        const x = point.x ?? 0;
        const y = point.y ?? 0;
        return { x: this.a * x + this.c * y + this.e, y: this.b * x + this.d * y + this.f, z: 0, w: 1 };
      }
    } as unknown as typeof DOMMatrix;
  }
  if (!scope.Path2D) {
    scope.Path2D = class {
      addPath() {}
      closePath() {}
      moveTo() {}
      lineTo() {}
      bezierCurveTo() {}
      quadraticCurveTo() {}
      arc() {}
      arcTo() {}
      ellipse() {}
      rect() {}
    } as unknown as typeof Path2D;
  }
}

async function lastPageBoxes(pdfBytes: Uint8Array, width: number, height: number) {
  ensurePdfjsDom();
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const pdfjsWorker = await import("pdfjs-dist/legacy/build/pdf.worker.mjs");
  (globalThis as typeof globalThis & { pdfjsWorker?: { WorkerMessageHandler: unknown } }).pdfjsWorker = {
    WorkerMessageHandler: pdfjsWorker.WorkerMessageHandler,
  };
  const task = pdfjs.getDocument({
    data: new Uint8Array(pdfBytes),
    disableWorker: true,
    isEvalSupported: false,
    useSystemFonts: true,
  } as Parameters<typeof pdfjs.getDocument>[0]);
  const doc = await task.promise;
  const page = await doc.getPage(doc.numPages);
  const boxes: Box[] = [];
  const text = await page.getTextContent();
  for (const item of text.items) {
    if (!("str" in item) || !item.str.trim() || !("transform" in item)) continue;
    const transform = item.transform as number[];
    const itemHeight = item.height || Math.abs(transform[3]) || 12;
    const itemWidth = item.width || item.str.length * itemHeight * 0.5;
    boxes.push({ x: transform[4], y: transform[5], width: itemWidth, height: itemHeight });
  }
  const painted = new Set<number>([
    pdfjs.OPS.stroke,
    pdfjs.OPS.closeStroke,
    pdfjs.OPS.fill,
    pdfjs.OPS.eoFill,
    pdfjs.OPS.fillStroke,
    pdfjs.OPS.eoFillStroke,
    pdfjs.OPS.closeFillStroke,
    pdfjs.OPS.closeEOFillStroke,
  ]);
  const ops = await page.getOperatorList();
  const stack: Matrix[] = [];
  let ctm: Matrix = [1, 0, 0, 1, 0, 0];
  for (let index = 0; index < ops.fnArray.length; index += 1) {
    const fn = ops.fnArray[index];
    const args = ops.argsArray[index] as unknown;
    if (fn === pdfjs.OPS.save) stack.push(ctm);
    else if (fn === pdfjs.OPS.restore) ctm = stack.pop() ?? ctm;
    else if (fn === pdfjs.OPS.transform && Array.isArray(args) && args.length >= 6) {
      ctm = multiply(ctm, [Number(args[0]), Number(args[1]), Number(args[2]), Number(args[3]), Number(args[4]), Number(args[5])]);
    } else if (fn === pdfjs.OPS.paintFormXObjectBegin && Array.isArray(args)) {
      stack.push(ctm);
      const matrix = args[0];
      if (Array.isArray(matrix) && matrix.length >= 6) {
        ctm = multiply(ctm, [Number(matrix[0]), Number(matrix[1]), Number(matrix[2]), Number(matrix[3]), Number(matrix[4]), Number(matrix[5])]);
      }
    } else if (fn === pdfjs.OPS.paintFormXObjectEnd) ctm = stack.pop() ?? ctm;
    else if (
      fn === pdfjs.OPS.paintImageXObject ||
      fn === pdfjs.OPS.paintInlineImageXObject ||
      fn === pdfjs.OPS.paintImageMaskXObject
    ) {
      const box = boxFromCorners([apply(ctm, 0, 0), apply(ctm, 1, 0), apply(ctm, 0, 1), apply(ctm, 1, 1)]);
      if (!pageBackdrop(box, width, height)) boxes.push(box);
    } else if (fn === pdfjs.OPS.constructPath && Array.isArray(args) && painted.has(Number(args[0]))) {
      const minMax = args[2];
      if (minMax && typeof minMax === "object" && "length" in minMax && Number(minMax.length) >= 4) {
        const bounds = minMax as ArrayLike<number>;
        const box = boxFromCorners([
          apply(ctm, Number(bounds[0]), Number(bounds[1])),
          apply(ctm, Number(bounds[2]), Number(bounds[1])),
          apply(ctm, Number(bounds[0]), Number(bounds[3])),
          apply(ctm, Number(bounds[2]), Number(bounds[3])),
        ]);
        if (box.width > 0.5 || box.height > 0.5) {
          if (!pageBackdrop(box, width, height)) boxes.push(box);
        }
      }
    }
  }
  page.cleanup();
  await task.destroy();
  return boxes;
}

function clear(boxes: Box[], target: Box) {
  return boxes.every((box) => !overlaps(box, target));
}

function drawStamp(page: PDFPage, font: Awaited<ReturnType<PDFDocument["embedFont"]>>, image: Awaited<ReturnType<PDFDocument["embedPng"]>>, signer: string, when: string, box: Box) {
  const ink = rgb(0.16, 0.13, 0.1);
  const imageHeight = Math.min(72, (image.height / image.width) * box.width);
  const imageWidth = (image.width / image.height) * imageHeight;
  let y = box.y + box.height - 14;
  page.drawText("Tanda tangan rumah sakit", { x: box.x, y, size: 11, font, color: ink });
  y -= 16;
  const who = latin(signer);
  if (who) {
    page.drawText(who, { x: box.x, y, size: 11, font, color: ink });
    y -= 14;
  }
  const dated = latin(when);
  if (dated) {
    page.drawText(dated, { x: box.x, y, size: 10, font, color: ink });
    y -= 10;
  }
  page.drawImage(image, {
    x: box.x,
    y: Math.max(box.y, y - imageHeight),
    width: Math.min(box.width, imageWidth),
    height: imageHeight,
  });
}

export async function stampSignature(pdfBytes: Uint8Array, pngBytes: Uint8Array, signer: string, when: string) {
  const pdf = await PDFDocument.load(pdfBytes);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const image = await pdf.embedPng(pngBytes);
  const last = pdf.getPages()[pdf.getPageCount() - 1];
  const { width, height } = last.getSize();
  const margin = 36;
  const blockWidth = Math.min(220, width - margin * 2);
  const blockHeight = 128;
  const rightX = width - margin - blockWidth;
  const bottomBox = { x: rightX, y: margin, width: blockWidth, height: blockHeight };

  let target = last;
  let box = bottomBox;
  try {
    const boxes = await lastPageBoxes(pdfBytes, width, height);
    if (!clear(boxes, bottomBox)) {
      const floor = boxes.reduce((lowest, item) => Math.min(lowest, item.y), height);
      const below = { x: rightX, y: Math.max(margin, floor - 12 - blockHeight), width: blockWidth, height: blockHeight };
      if (below.y >= margin && clear(boxes, below) && below.y + blockHeight <= floor - 4) box = below;
      else {
        target = pdf.addPage([width, height]);
        box = { x: width - margin - blockWidth, y: margin, width: blockWidth, height: blockHeight };
      }
    }
  } catch (error) {
    console.error("signature-place", error instanceof Error ? error.message : error);
    target = pdf.addPage([width, height]);
    box = { x: width - margin - blockWidth, y: margin, width: blockWidth, height: blockHeight };
  }

  drawStamp(target, font, image, signer, when, box);
  return Buffer.from(await pdf.save({ useObjectStreams: true }));
}
