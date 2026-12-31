"use client";

import { useEffect, useMemo, useState } from "react";
import { api, ClientError } from "@/lib/client";
import { todayJakarta } from "@/lib/dates";
import { shiftKey } from "@/lib/shifts";
import { HP180_KITS, kitAt, serviceMark, serviceStatus } from "@/lib/hp180";
import { nextSort, sortRows, type SortDir } from "@/lib/sort-rows";
import { ReportExports } from "./ReportExports";
import { SortableTh } from "./SortableTh";
import { useI18n } from "./Providers";
import { ErrorLine, Field, StatusMark } from "./ui";

type Report = {
  id: string;
  workDate: string;
  shift: number;
  phase: "start" | "end";
  compressorHours: number;
  fillerHours: number;
  compressorPhotoUrl: string;
  generatorPhotoUrl: string;
  fillerPhotoUrl: string;
  meterPhotoUrl: string;
  notes: string;
  operatorName: string;
};

type Row = Report & {
  serviceMark: number;
  kit: string;
  reference: string;
  remaining: number;
  status: "now" | "soon" | "later";
};

type SortKey = "workDate" | "operatorName" | "compressorHours" | "fillerHours" | "serviceMark" | "kit" | "remaining" | "notes";

export function CompanyMachines() {
  const { t } = useI18n();
  const today = todayJakarta();
  const [from, setFrom] = useState(`${today.slice(0, 7)}-01`);
  const [to, setTo] = useState(today);
  const [reports, setReports] = useState<Report[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sortKey, setSortKey] = useState<SortKey | null>("workDate");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    document.title = `${t("machines.title")} · SWM`;
  }, [t]);

  useEffect(() => {
    if (!from || !to || from > to) return;
    let cancel = false;
    setLoading(true);
    void api<{ reports: Report[] }>(`/api/machine-reports?from=${from}&to=${to}`)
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

  const rows: Row[] = useMemo(
    () =>
      reports.map((report) => {
        const mark = serviceMark(report.fillerHours);
        const kit = kitAt(mark);
        const timing = serviceStatus(report.fillerHours, mark);
        return {
          ...report,
          serviceMark: mark,
          kit,
          reference: HP180_KITS[kit].reference,
          remaining: timing.remaining,
          status: timing.status,
        };
      }),
    [reports],
  );

  const sorted = useMemo(() => sortRows(rows, sortKey, sortDir), [rows, sortKey, sortDir]);
  const latest = rows[0] ?? null;
  const opened = sorted.find((row) => row.id === openId) ?? null;

  function onSort(key: SortKey) {
    const next = nextSort(sortKey, sortDir, key);
    setSortKey(next.key);
    setSortDir(next.dir);
  }

  return (
    <div className="stack">
      <div>
        <h1 style={{ fontSize: 32, letterSpacing: "-0.02em", fontWeight: 500 }}>{t("machines.title")}</h1>
        <p className="muted">{t("machines.intro")}</p>
        <p className="muted">{t("machines.open")}</p>
      </div>
      {latest ? (
        <ul className="fact-row">
          <li>
            <strong className="mono">{latest.fillerHours}</strong>
            <span>{t("machines.fillerNow")}</span>
          </li>
          <li>
            <strong className="mono">{latest.compressorHours}</strong>
            <span>{t("machines.compressorNow")}</span>
          </li>
          <li>
            <strong className="mono">
              {latest.serviceMark} · {latest.kit}
            </strong>
            <span>{t("machines.nextKit")}</span>
          </li>
          <li>
            <StatusMark tone={latest.status === "now" ? "danger" : latest.status === "soon" ? "warn" : "ok"}>
              {latest.status === "now" ? t("maint.now") : latest.status === "soon" ? t("maint.soon") : t("maint.later")}
            </StatusMark>
          </li>
        </ul>
      ) : null}
      <div className="row">
        <Field label={t("ops.from")}>
          <input className="field" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
        </Field>
        <Field label={t("ops.to")}>
          <input className="field" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
        </Field>
        <ReportExports report="machines" from={from} to={to} />
      </div>
      <ErrorLine code={error} />
      <div className="table-wrap" style={{ opacity: loading ? 0.72 : 1 }}>
        <table className="data">
          <thead>
            <tr>
              <SortableTh label={t("fill.date")} active={sortKey === "workDate"} dir={sortDir} onSort={() => onSort("workDate")} />
              <th>{t("common.shift")}</th>
              <th>{t("machineRun.phase")}</th>
              <SortableTh label={t("company.col.operator")} active={sortKey === "operatorName"} dir={sortDir} onSort={() => onSort("operatorName")} />
              <SortableTh label={t("machineRun.compressorHours")} active={sortKey === "compressorHours"} dir={sortDir} align="right" onSort={() => onSort("compressorHours")} />
              <SortableTh label={t("machineRun.fillerHours")} active={sortKey === "fillerHours"} dir={sortDir} align="right" onSort={() => onSort("fillerHours")} />
              <SortableTh label={t("machines.serviceAt")} active={sortKey === "serviceMark"} dir={sortDir} align="right" onSort={() => onSort("serviceMark")} />
              <SortableTh label={t("machines.kit")} active={sortKey === "kit"} dir={sortDir} onSort={() => onSort("kit")} />
              <SortableTh label={t("machines.remaining")} active={sortKey === "remaining"} dir={sortDir} align="right" onSort={() => onSort("remaining")} />
              <th>{t("machines.status")}</th>
              <SortableTh label={t("fill.notes")} active={sortKey === "notes"} dir={sortDir} onSort={() => onSort("notes")} />
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 ? (
              <tr>
                <td colSpan={11}>{t("empty.table")}</td>
              </tr>
            ) : (
              sorted.map((row) => (
                <tr
                  key={row.id}
                  className={openId === row.id ? "pick is-open" : "pick"}
                  tabIndex={0}
                  aria-expanded={openId === row.id}
                  onClick={() => setOpenId(row.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setOpenId(row.id);
                    }
                  }}
                >
                  <td className="mono">{row.workDate}</td>
                  <td>{t(shiftKey(row.shift))}</td>
                  <td>{row.phase === "end" ? t("machineRun.end") : t("machineRun.start")}</td>
                  <td>{row.operatorName}</td>
                  <td className="num mono">{row.compressorHours}</td>
                  <td className="num mono">{row.fillerHours}</td>
                  <td className="num mono">{row.serviceMark}</td>
                  <td className="mono">
                    {row.kit} · {row.reference}
                  </td>
                  <td className="num mono">{row.remaining}</td>
                  <td>
                    <StatusMark tone={row.status === "now" ? "danger" : row.status === "soon" ? "warn" : "ok"}>
                      {row.status === "now" ? t("maint.now") : row.status === "soon" ? t("maint.soon") : t("maint.later")}
                    </StatusMark>
                  </td>
                  <td>{row.notes}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {opened ? (
        <section className="stack">
          <div className="spread">
            <h2 style={{ fontSize: 22, fontWeight: 500 }}>{t("machines.photos")}</h2>
            <button type="button" className="btn" onClick={() => setOpenId(null)}>
              {t("machines.close")}
            </button>
          </div>
          <p className="muted">
            <span className="mono">{opened.workDate}</span> · {t(shiftKey(opened.shift))} · {opened.phase === "end" ? t("machineRun.end") : t("machineRun.start")} · {opened.operatorName}
          </p>
          <div className="machine-photos">
            {(
              [
                ["machineRun.compressorPhoto", opened.compressorPhotoUrl],
                ["machineRun.generatorPhoto", opened.generatorPhotoUrl],
                ["machineRun.fillerPhoto", opened.fillerPhotoUrl],
                ["machineRun.meterPhoto", opened.meterPhotoUrl],
              ] as const
            ).map(([label, url]) => (
              <figure key={label} className="stack">
                <figcaption className="field-label">{t(label)}</figcaption>
                <a href={url} target="_blank" rel="noreferrer">
                  <img className="proof" src={url} alt={t(label)} />
                </a>
              </figure>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
