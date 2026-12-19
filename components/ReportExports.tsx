"use client";

import { validExportRange } from "@/lib/date-range";
import { useI18n } from "./Providers";

type Props = { report: "operations" | "machines"; from: string; to: string };

export function ReportExports({ report, from, to }: Props) {
  const { lang, t } = useI18n();
  const query = new URLSearchParams({ from, to, lang });
  const excelOk = validExportRange(from, to, "xlsx");
  const pdfOk = validExportRange(from, to, "pdf");

  function preview(label: string, href: string | null, primary = false) {
    const className = primary ? "btn btn-primary self-end" : "btn self-end";
    if (!href) return <button type="button" className={className} disabled>{label}</button>;
    return (
      <a className={className} href={href} target="_blank" rel="noopener noreferrer">
        {label}<span className="sr-only"> ({t("preview.newTab")})</span>
      </a>
    );
  }

  return (
    <>
      {report === "operations" && preview(t("ops.exportPdf"), pdfOk ? `/api/operations/pdf?${query}` : null)}
      {preview(t("ops.exportXlsx"), excelOk ? `/preview/excel/${report}?${query}` : null, true)}
      {!excelOk ? (
        <p className="field-hint basis-full" role="status">{t("preview.range")}</p>
      ) : report === "operations" && !pdfOk ? (
        <p className="field-hint basis-full" role="status">{t("preview.pdfRange")}</p>
      ) : null}
    </>
  );
}
