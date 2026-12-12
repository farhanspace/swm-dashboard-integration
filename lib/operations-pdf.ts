import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";

export type RecapRow = {
  timestamp: string;
  officer: string;
  day: string;
  month: string;
  year: string;
  start: string;
  cylinders: string;
  end: string;
  shift: string;
  notes: string;
  verification: string;
};

export type RecapInput = {
  hospital: string;
  monthLabel: string;
  fromLabel: string;
  toLabel: string;
  monthCaption: string;
  fromCaption: string;
  toCaption: string;
  empty: string;
  rows: RecapRow[];
};

const WIDTH = 1190.55;
const HEIGHT = 841.89;
const LEFT = 28;
const INK = rgb(0.11, 0.1, 0.08);
const MUTED = rgb(0.42, 0.39, 0.36);
const LINE = rgb(0.78, 0.75, 0.7);
const COPPER = rgb(0.71, 0.33, 0.16);
const HEAD = rgb(0.95, 0.93, 0.89);

const COLS: { key: keyof RecapRow; width: number }[] = [
  { key: "timestamp", width: 108 },
  { key: "officer", width: 132 },
  { key: "day", width: 36 },
  { key: "month", width: 78 },
  { key: "year", width: 42 },
  { key: "start", width: 78 },
  { key: "cylinders", width: 62 },
  { key: "end", width: 78 },
  { key: "shift", width: 58 },
  { key: "notes", width: 376 },
  { key: "verification", width: 86 },
];

const HEADINGS = ["Timestamp", "NAMA PETUGAS", "TGL", "BL", "TH", "JAM MULAI", "JUMLAH", "JAM BERAKHIR", "JAM KERJA", "KETERANGAN", "VERIFIKASI"];

function pdfText(value: string) {
  return value.normalize("NFKD").replace(/[^\x20-\x7E]/g, "").replace(/\s+/g, " ").trim();
}

function wrap(text: string, font: PDFFont, size: number, width: number) {
  const words = pdfText(text).split(" ").filter(Boolean);
  if (words.length === 0) return [""];
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) <= width) current = next;
    else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 4);
}

function drawRow(page: PDFPage, font: PDFFont, bold: PDFFont, y: number, values: string[], header = false) {
  const size = header ? 7 : 8;
  const face = header ? bold : font;
  const lines = values.map((value, index) => wrap(value, face, size, COLS[index].width - 8));
  const rowHeight = Math.max(...lines.map((line) => line.length)) * (size + 2) + 8;
  let x = LEFT;
  page.drawRectangle({ x, y: y - rowHeight, width: WIDTH - LEFT * 2, height: rowHeight, color: header ? HEAD : rgb(1, 1, 1), borderColor: LINE, borderWidth: 0.4 });
  for (let index = 0; index < COLS.length; index += 1) {
    const column = COLS[index];
    if (index > 0) {
      page.drawLine({ start: { x, y }, end: { x, y: y - rowHeight }, thickness: 0.4, color: LINE });
    }
    lines[index].forEach((line, lineIndex) => {
      page.drawText(line, { x: x + 4, y: y - 12 - lineIndex * (size + 2), size, font: face, color: INK });
    });
    x += column.width;
  }
  return rowHeight;
}

function drawBanner(page: PDFPage, font: PDFFont, bold: PDFFont, input: RecapInput) {
  page.drawText(pdfText("REKAP DATA PENGISIAN TABUNG GO"), { x: LEFT, y: HEIGHT - 36, size: 13, font: bold, color: INK });
  page.drawText(pdfText(input.hospital || "SWM"), { x: LEFT, y: HEIGHT - 54, size: 11, font: bold, color: INK });
  page.drawText("swm medical", { x: WIDTH - 180, y: HEIGHT - 36, size: 12, font: bold, color: COPPER });
  page.drawText("pt. satya wira mandiri", { x: WIDTH - 180, y: HEIGHT - 52, size: 8, font, color: MUTED });
  const meta = [
    [input.monthCaption, input.monthLabel],
    [input.fromCaption, input.fromLabel],
    [input.toCaption, input.toLabel],
  ];
  meta.forEach(([label, value], index) => {
    const y = HEIGHT - 84 - index * 14;
    page.drawText(pdfText(label), { x: LEFT, y, size: 9, font, color: MUTED });
    page.drawText(pdfText(value), { x: LEFT + 92, y, size: 9, font: bold, color: INK });
  });
  page.drawLine({ start: { x: LEFT, y: HEIGHT - 132 }, end: { x: WIDTH - LEFT, y: HEIGHT - 132 }, thickness: 1.5, color: COPPER });
}

export async function buildOperationsPdf(input: RecapInput) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let page = pdf.addPage([WIDTH, HEIGHT]);
  drawBanner(page, font, bold, input);
  let y = HEIGHT - 146;
  y -= drawRow(page, font, bold, y, HEADINGS, true);
  const blank = COLS.map((_, index) => (index === 9 ? input.empty : ""));
  const rows = input.rows.length > 0 ? input.rows.map((row) => COLS.map((column) => row[column.key])) : [blank];
  for (const values of rows) {
    const padded = values.length === COLS.length ? values : [...values, ...Array(COLS.length - values.length).fill("")];
    const probe = Math.max(...padded.map((value, index) => wrap(value, font, 8, COLS[index].width - 8).length));
    const height = probe * 10 + 8;
    if (y - height < 28) {
      page = pdf.addPage([WIDTH, HEIGHT]);
      y = HEIGHT - 36;
      y -= drawRow(page, font, bold, y, HEADINGS, true);
    }
    y -= drawRow(page, font, bold, y, padded);
  }
  return Buffer.from(await pdf.save({ useObjectStreams: true }));
}
