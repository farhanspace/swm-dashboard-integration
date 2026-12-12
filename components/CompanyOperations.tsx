"use client";

import { useEffect, useMemo, useState } from "react";
import { api, ClientError } from "@/lib/client";
import { todayJakarta } from "@/lib/dates";
import { nextSort, sortRows, type SortDir } from "@/lib/sort-rows";
import { SortableTh } from "./SortableTh";
import { useI18n } from "./Providers";
import { ErrorLine, Field } from "./ui";

type Report = {
  id: string;
  workDate: string;
  startTime: string;
  endTime: string;
  cylinders6: number;
  cylinders1: number;
  cylinderCount: number;
  shift: number;
  notes: string;
  operatorName: string;
};

type SortKey = "workDate" | "startTime" | "endTime" | "cylinders6" | "cylinders1" | "cylinderCount" | "shift" | "notes" | "operatorName";

export function CompanyOperations() {
  const { lang, t } = useI18n();
  const today = todayJakarta();
  const [from, setFrom] = useState(`${today.slice(0, 7)}-01`);
  const [to, setTo] = useState(today);
  const [cylinders, setCylinders] = useState("");
  const [reports, setReports] = useState<Report[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sortKey, setSortKey] = useState<SortKey | null>("workDate");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  useEffect(() => {
    document.title = `${t("ops.title")} · SWM`;
    void api<{ cylinders: number | null }>("/api/oxygen-target")
      .then((result) => setCylinders(result.cylinders == null ? "" : String(result.cylinders)))
      .catch((err: unknown) => setError(err instanceof ClientError ? err.code : "SERVER"));
  }, [t]);

  useEffect(() => {
    if (!from || !to || from > to) return;
    let cancel = false;
    setLoading(true);
    void api<{ reports: Report[] }>(`/api/fill-reports?from=${from}&to=${to}`)
      .then((result) => {
        if (!cancel) setReports(result.reports);
      })
      .catch((err: unknown) => {
        if (!cancel) setError(err instanceof ClientError ? err.code : "SERVER");
      })
      .finally(() => {
        if (!cancel) setLoading(false);
      });
    return () => {
      cancel = true;
    };
  }, [from, to]);

  const sorted = useMemo(() => sortRows(reports, sortKey, sortDir), [reports, sortKey, sortDir]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const value = Number(cylinders);
    if (!Number.isInteger(value) || value < 1) {
      setError("FIELDS_REQUIRED");
      return;
    }
    setPending(true);
    setError(null);
    try {
      const result = await api<{ cylinders: number }>("/api/oxygen-target", {
        method: "PUT",
        body: JSON.stringify({ cylinders: value }),
      });
      setCylinders(String(result.cylinders));
      window.dispatchEvent(new Event("swm-warnings"));
    } catch (err) {
      setError(err instanceof ClientError ? err.code : "SERVER");
    } finally {
      setPending(false);
    }
  }

  function onSort(key: SortKey) {
    const next = nextSort(sortKey, sortDir, key);
    setSortKey(next.key);
    setSortDir(next.dir);
  }

  const rangeOk = Boolean(from && to && from <= to);
  const query = `from=${from}&to=${to}&lang=${lang}`;

  return (
    <div className="stack">
      <div>
        <h1 style={{ fontSize: 32, letterSpacing: "-0.02em", fontWeight: 500 }}>{t("ops.title")}</h1>
        <p className="muted">{t("ops.intro")}</p>
      </div>
      <form className="row" onSubmit={(event) => void save(event)}>
        <Field label={t("ops.dailyTarget")} hint={t("ops.dailyHint")}>
          <input className="field mono" inputMode="numeric" value={cylinders} onChange={(event) => setCylinders(event.target.value)} />
        </Field>
        <button className="btn btn-primary" type="submit" disabled={pending} style={{ alignSelf: "end" }}>
          {pending ? t("action.saving") : t("action.save")}
        </button>
      </form>
      <div className="row">
        <Field label={t("ops.from")}>
          <input className="field" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
        </Field>
        <Field label={t("ops.to")}>
          <input className="field" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
        </Field>
        <a className="btn" href={rangeOk ? `/api/operations/pdf?${query}` : undefined} aria-disabled={!rangeOk} style={{ alignSelf: "end", pointerEvents: rangeOk ? undefined : "none", opacity: rangeOk ? 1 : 0.5 }}>
          {t("ops.exportPdf")}
        </a>
        <a className="btn btn-primary" href={rangeOk ? `/api/operations/xlsx?${query}` : undefined} aria-disabled={!rangeOk} style={{ alignSelf: "end", pointerEvents: rangeOk ? undefined : "none", opacity: rangeOk ? 1 : 0.5 }}>
          {t("ops.exportXlsx")}
        </a>
      </div>
      <ErrorLine code={error} />
      <div className="table-wrap" style={{ opacity: loading ? 0.72 : 1 }}>
        <table className="data">
          <thead>
            <tr>
              <SortableTh label={t("fill.date")} active={sortKey === "workDate"} dir={sortDir} onSort={() => onSort("workDate")} />
              <SortableTh label={t("fill.start")} active={sortKey === "startTime"} dir={sortDir} onSort={() => onSort("startTime")} />
              <SortableTh label={t("fill.end")} active={sortKey === "endTime"} dir={sortDir} onSort={() => onSort("endTime")} />
              <SortableTh label={t("fill.count6")} active={sortKey === "cylinders6"} dir={sortDir} align="right" onSort={() => onSort("cylinders6")} />
              <SortableTh label={t("fill.count1")} active={sortKey === "cylinders1"} dir={sortDir} align="right" onSort={() => onSort("cylinders1")} />
              <SortableTh label={t("fill.count")} active={sortKey === "cylinderCount"} dir={sortDir} align="right" onSort={() => onSort("cylinderCount")} />
              <SortableTh label={t("common.shift")} active={sortKey === "shift"} dir={sortDir} onSort={() => onSort("shift")} />
              <SortableTh label={t("fill.notes")} active={sortKey === "notes"} dir={sortDir} onSort={() => onSort("notes")} />
              <SortableTh label={t("company.col.operator")} active={sortKey === "operatorName"} dir={sortDir} onSort={() => onSort("operatorName")} />
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 ? (
              <tr>
                <td colSpan={9}>{t("empty.table")}</td>
              </tr>
            ) : (
              sorted.map((row) => (
                <tr key={row.id}>
                  <td className="mono">{row.workDate}</td>
                  <td className="mono">{row.startTime}</td>
                  <td className="mono">{row.endTime}</td>
                  <td className="num">{row.cylinders6}</td>
                  <td className="num">{row.cylinders1}</td>
                  <td className="num">{row.cylinderCount}</td>
                  <td>{t(row.shift === 1 ? "shift.1" : "shift.2")}</td>
                  <td>{row.notes}</td>
                  <td>{row.operatorName}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
