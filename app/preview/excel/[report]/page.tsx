import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requirePage } from "@/lib/auth";
import { validExportRange } from "@/lib/date-range";
import { dictionaries, translate, type Lang } from "@/lib/i18n";
import { reportSheet } from "@/lib/report-sheets";

type PageProps = {
  params: Promise<{ report: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function previewDetails({ params, searchParams }: PageProps) {
  const { report } = await params;
  if (report !== "operations" && report !== "machines") notFound();
  const query = await searchParams;
  const lang = query.lang === "en" ? "en" : "id";
  const title = translate(lang, "preview.title", {
    report: dictionaries[lang][report === "operations" ? "ops.title" : "machines.title"],
  });
  return { report, lang, title, query } as const;
}

export async function generateMetadata(props: PageProps) {
  const { title } = await previewDetails(props);
  return { title: `${title} · SWM` };
}

export default async function ExcelPreview(props: PageProps) {
  await requirePage(["company", "admin"]);
  const { report, lang, title, query } = await previewDetails(props);
  const from = typeof query.from === "string" ? query.from : "";
  const to = typeof query.to === "string" ? query.to : "";
  const text = dictionaries[lang];
  return (
    <main className="main mx-auto stack" lang={lang}>
      <h1 className="text-xl font-medium">{title}</h1>
      {validExportRange(from, to, "xlsx") ? (
        <Suspense fallback={<p role="status">{text["preview.loading"]}</p>}>
          <Sheet report={report} from={from} to={to} lang={lang} />
        </Suspense>
      ) : (
        <p role="alert">{text["preview.range"]}</p>
      )}
    </main>
  );
}

async function Sheet({ report, from, to, lang }: { report: "operations" | "machines"; from: string; to: string; lang: Lang }) {
  const text = dictionaries[lang];
  let sheet;
  try {
    sheet = await reportSheet(report, from, to, lang);
  } catch (error) {
    console.error("Excel preview failed", error);
    return <p role="alert">{text["preview.error"]}</p>;
  }
  const query = new URLSearchParams({ from, to, lang });
  return (
    <>
      <div className="spread">
        <p className="muted mono">{from} – {to}</p>
        <a className="btn btn-primary" href={`/api/${report}/xlsx?${query}`} download>
          {text["preview.download"]}
        </a>
      </div>
      {sheet.rows.length === 0 && <p role="status">{text["preview.empty"]}</p>}
      <div className="table-wrap min-w-0 max-h-[70vh]" role="region" aria-label={sheet.name} tabIndex={0}>
        <table className="data min-w-[60rem]">
          <thead>
            <tr>
              {sheet.headers.map((header, index) => (
                <th key={header} scope="col" className={typeof sheet.rows[0]?.[index] === "number" ? "num" : undefined}>
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sheet.rows.map((row, index) => (
              <tr key={index}>
                {row.map((cell, column) => (
                  <td key={column} className={typeof cell === "number" ? "num mono" : "whitespace-pre-wrap break-words first:whitespace-nowrap"}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
