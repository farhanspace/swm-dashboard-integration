import ExcelJS from "exceljs";

export async function workbookBuffer(sheetName: string, headers: string[], rows: (string | number | null | undefined)[][]) {
  const book = new ExcelJS.Workbook();
  book.creator = "SWM Fill log";
  book.created = new Date();
  const sheet = book.addWorksheet(sheetName.slice(0, 31));
  sheet.addRow(headers);
  const head = sheet.getRow(1);
  head.font = { bold: true };
  for (const row of rows) sheet.addRow(row.map((cell) => (cell == null ? "" : cell)));
  sheet.columns.forEach((column) => {
    let width = 12;
    column.eachCell?.({ includeEmpty: true }, (cell) => {
      const length = String(cell.value ?? "").length;
      if (length + 2 > width) width = Math.min(48, length + 2);
    });
    column.width = width;
  });
  const buffer = await book.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
