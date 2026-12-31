"use client";

import { useEffect, useState } from "react";
import { formatBar, formatClock, formatDate, formatTime } from "@/lib/dates";
import { COMPANY_STEP_LABEL, GAS_LABEL, PHASE_LABEL, STATUS_LABEL } from "@/lib/labels";
import { isShift, shiftKey } from "@/lib/shifts";
import type { BatchDto, MachineCheckDto, SummaryDto } from "@/lib/types";
import { companySequence } from "@/lib/workflow";
import { useI18n } from "./Providers";
import { ErrorLine, StatusMark } from "./ui";
import { useDay } from "./useDay";

type Tab = "batches" | "summaries" | "attendance" | "machine";
type ShiftFilter = "all" | 1 | 2 | 3;

export function CompanyDesk() {
  const { lang, t } = useI18n();
  const { data, error, loading, reload, setDate } = useDay();
  const [tab, setTab] = useState<Tab>("batches");
  const [shift, setShift] = useState<ShiftFilter>("all");
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<Tab>("batches");
  const [exportError, setExportError] = useState<string | null>(null);

  useEffect(() => {
    document.title = `${t("company.title")} · SWM`;
  }, [t]);

  if (!data && loading) {
    return (
      <div className="skeleton" role="status">
        <span className="sr-only">{t("common.loading")}</span>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="stack">
        <ErrorLine code={error} />
        <button type="button" className="btn" onClick={() => void reload()}>
          {t("action.retry")}
        </button>
      </div>
    );
  }

  const needle = query.trim().toLowerCase();
  const inShift = <T extends { shift: number }>(rows: T[]) => (shift === "all" ? rows : rows.filter((row) => row.shift === shift));
  const batches = inShift(data.batches).filter((row) => {
    if (!needle) return true;
    return `${row.serials.join(" ")} ${row.operatorName} ${row.gasType} ${row.batchNumber}`.toLowerCase().includes(needle);
  });
  const summaries = inShift(data.summaries).filter((row) => !needle || `${row.operatorName} ${row.notes ?? ""}`.toLowerCase().includes(needle));
  const attendance = inShift(data.attendance).filter((row) => !needle || row.operatorName.toLowerCase().includes(needle));
  const machines = data.machineChecks.filter((row) => (shift === "all" ? true : row.shift === shift)).filter((row) => !needle || row.operatorName.toLowerCase().includes(needle));

  const viewedBatches = inShift(data.batches);
  const cylinders = viewedBatches.reduce((sum, row) => sum + row.cylinderCount, 0);
  const pending = viewedBatches.filter((row) => !row.verified).length;
  const onClock = inShift(data.attendance).filter((row) => !row.clockOutAt).length;
  const sequence = companySequence(data);

  async function download() {
    setExportError(null);
    const response = await fetch(`/api/export?date=${data!.date}&kind=${kind === "summaries" ? "summaries" : kind === "attendance" ? "attendance" : kind === "machine" ? "machine" : "batches"}`);
    if (!response.ok) {
      setExportError("FORBIDDEN");
      return;
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `swm-${kind}-${data!.date}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="stack" style={{ opacity: loading ? 0.72 : 1 }}>
      <div className="company-lead">
        <div>
          <p className="kicker">
            <span className="mono">{formatDate(data.date, lang)}</span>
            {" · "}
            {t("company.title")}
          </p>
          <h1 className="figure">
            <span className="sr-only">{t("company.cylindersLabel")} </span>
            {cylinders}
          </h1>
          <p>{t("company.cylindersLabel")}</p>
          <ul className="fact-row">
            <li>
              <strong>{viewedBatches.length}</strong>
              <span>{t("company.batches")}</span>
            </li>
            <li>
              <strong>{pending}</strong>
              <span>{t("company.pending")}</span>
            </li>
            <li>
              <strong>{onClock}</strong>
              <span>{t("company.onClock")}</span>
            </li>
          </ul>
        </div>
        <div>
          <div className="spread">
            <h2 style={{ fontSize: 16, fontWeight: 500 }}>{t("company.sequence")}</h2>
            <span className="muted" style={{ fontSize: 13 }}>{t("company.fullDay")}</span>
          </div>
          <ol className="sequence">
            {sequence.map((step, index) => (
              <li key={step.id} className={step.state === "open" ? "is-open" : undefined}>
                <span className="idx">{String(index + 1).padStart(2, "0")}</span>
                <span>
                  <span className="step-name">{t(COMPANY_STEP_LABEL[step.id])}</span>
                  <span className="muted" style={{ display: "block", fontSize: 13 }}>
                    {step.state === "done" ? t("status.done") : step.state === "open" ? t("status.open") : t("status.waiting")}
                    {step.person ? ` · ${step.person}` : ""}
                    {step.status ? ` · ${t(STATUS_LABEL[step.status])}` : ""}
                    {step.count != null ? ` · ${step.count}` : ""}
                  </span>
                </span>
                <span className="mono">{step.time ? formatClock(step.time, lang) : "—"}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className="row no-print">
        <label className="field-block" style={{ width: 180 }}>
          <span className="field-label">{t("common.date")}</span>
          <input className="field" type="date" max={data.today} value={data.date} onChange={(event) => event.target.value && setDate(event.target.value)} />
        </label>
        <label className="field-block" style={{ width: 160 }}>
          <span className="field-label">{t("common.shift")}</span>
          <select className="field" value={String(shift)} onChange={(event) => setShift(event.target.value === "all" ? "all" : isShift(Number(event.target.value)) ? (Number(event.target.value) as 1 | 2 | 3) : "all")}>
            <option value="all">{t("shift.all")}</option>
            <option value="1">{t("shift.1")}</option>
            <option value="2">{t("shift.2")}</option>
            <option value="3">{t("shift.3")}</option>
          </select>
        </label>
        <label className="field-block" style={{ minWidth: 220, flex: 1 }}>
          <span className="field-label">{t("company.search")}</span>
          <input className="field" value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <label className="field-block" style={{ width: 180 }}>
          <span className="field-label">CSV</span>
          <select className="field" value={kind} onChange={(event) => setKind(event.target.value as Tab)}>
            <option value="batches">{t("company.tab.batches")}</option>
            <option value="summaries">{t("company.tab.summaries")}</option>
            <option value="attendance">{t("company.tab.attendance")}</option>
            <option value="machine">{t("company.tab.machine")}</option>
          </select>
        </label>
        <button type="button" className="btn" style={{ alignSelf: "end" }} onClick={() => void download()}>
          {t("action.exportCsv")}
        </button>
        <button type="button" className="btn" style={{ alignSelf: "end" }} onClick={() => window.print()}>
          {t("action.print")}
        </button>
      </div>
      <ErrorLine code={exportError} />

      <div className="tabs no-print" role="tablist">
        {(["batches", "summaries", "attendance", "machine"] as Tab[]).map((id) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
            {t(id === "batches" ? "company.tab.batches" : id === "summaries" ? "company.tab.summaries" : id === "attendance" ? "company.tab.attendance" : "company.tab.machine")}
          </button>
        ))}
      </div>

      <LogBlock title={t("company.tab.batches")} hidden={tab !== "batches"}>
        <BatchTable rows={batches} empty={t("empty.table")} noMatch={needle ? t("company.noMatch") : null} />
      </LogBlock>
      <LogBlock title={t("company.tab.summaries")} hidden={tab !== "summaries"}>
        <SummaryTable rows={summaries} />
      </LogBlock>
      <LogBlock title={t("company.tab.attendance")} hidden={tab !== "attendance"}>
        <div className="table-wrap panel">
          <table className="data">
            <thead>
              <tr>
                <th>{t("company.col.operator")}</th>
                <th>{t("company.col.shift")}</th>
                <th>{t("company.col.in")}</th>
                <th>{t("company.col.out")}</th>
                <th>{t("company.col.status")}</th>
              </tr>
            </thead>
            <tbody>
              {attendance.length === 0 ? (
                <tr>
                  <td colSpan={5}>{needle ? t("company.noMatch") : t("empty.table")}</td>
                </tr>
              ) : (
                attendance.map((row) => (
                  <tr key={row.id}>
                    <td>
                      {row.operatorName}
                      {row.station ? <span className="muted" style={{ display: "block" }}>{row.station}</span> : null}
                    </td>
                    <td>{t(shiftKey(row.shift))}</td>
                    <td className="mono">{formatClock(row.clockInAt, lang)}</td>
                    <td className="mono">{formatClock(row.clockOutAt, lang)}</td>
                    <td>
                      <StatusMark tone={row.clockOutAt ? "neutral" : "ok"}>{row.clockOutAt ? t("status.clockedOut") : t("status.clockedIn")}</StatusMark>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </LogBlock>
      <LogBlock title={t("company.tab.machine")} hidden={tab !== "machine"}>
        <MachineTable rows={machines} />
      </LogBlock>
    </div>
  );
}

function LogBlock({ title, hidden, children }: { title: string; hidden: boolean; children: React.ReactNode }) {
  return (
    <section className={hidden ? "stack screen-only" : "stack"}>
      <h2 className="print-only" style={{ fontSize: 18, fontWeight: 500 }}>{title}</h2>
      {children}
    </section>
  );
}

function BatchTable({ rows, empty, noMatch }: { rows: BatchDto[]; empty: string; noMatch: string | null }) {
  const { lang, t } = useI18n();
  return (
    <div className="table-wrap panel">
      <table className="data">
        <thead>
          <tr>
            <th>{t("company.col.batch")}</th>
            <th>{t("company.col.shift")}</th>
            <th>{t("company.col.gas")}</th>
            <th>{t("company.col.serials")}</th>
            <th className="num">{t("company.col.pressure")}</th>
            <th>{t("company.col.operator")}</th>
            <th>{t("company.col.time")}</th>
            <th>{t("company.col.status")}</th>
            <th>{t("photo.alt")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={9}>{noMatch || empty}</td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr key={row.id}>
                <td className="mono">{String(row.batchNumber).padStart(2, "0")}</td>
                <td>{t(shiftKey(row.shift))}</td>
                <td>{t(GAS_LABEL[row.gasType])}</td>
                <td className="mono">{row.serials.join(" · ")}</td>
                <td className="num mono">{formatBar(row.pressureBar)}</td>
                <td>{row.operatorName}</td>
                <td className="mono">{formatTime(row.createdAt, lang)}</td>
                <td>
                  <StatusMark tone={row.verified ? "ok" : "warn"}>{row.verified ? t("status.verifiedRs") : t("status.pendingRs")}</StatusMark>
                </td>
                <td>{row.photoUrl ? <Thumb href={row.photoUrl} /> : t("photo.none")}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

function SummaryTable({ rows }: { rows: SummaryDto[] }) {
  const { lang, t } = useI18n();
  return (
    <div className="table-wrap panel">
      <table className="data">
        <thead>
          <tr>
            <th>{t("company.col.shift")}</th>
            <th className="num">{t("company.col.batch")}</th>
            <th className="num">{t("company.col.cylinders")}</th>
            <th>{t("company.col.operator")}</th>
            <th>{t("company.col.time")}</th>
            <th>{t("company.col.status")}</th>
            <th>{t("company.col.note")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={7}>{t("empty.table")}</td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr key={row.id}>
                <td>{t(shiftKey(row.shift))}</td>
                <td className="num">{row.totalBatches}</td>
                <td className="num">{row.totalCylinders}</td>
                <td>{row.operatorName}</td>
                <td className="mono">{formatTime(row.createdAt, lang)}</td>
                <td>
                  <StatusMark tone={row.verified ? "ok" : "warn"}>{row.verified ? t("status.verifiedRs") : t("status.pendingRs")}</StatusMark>
                </td>
                <td>{row.notes || "—"}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

function MachineTable({ rows }: { rows: MachineCheckDto[] }) {
  const { lang, t } = useI18n();
  return (
    <div className="table-wrap panel">
      <table className="data">
        <thead>
          <tr>
            <th>{t("company.col.phase")}</th>
            <th>{t("company.col.shift")}</th>
            <th>{t("company.col.status")}</th>
            <th>{t("company.col.operator")}</th>
            <th>{t("company.col.time")}</th>
            <th>{t("company.col.note")}</th>
            <th>{t("photo.alt")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={7}>{t("empty.table")}</td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr key={row.id}>
                <td>{t(PHASE_LABEL[row.phase])}</td>
                <td>{t(shiftKey(row.shift))}</td>
                <td>
                  <StatusMark tone={row.status === "pass" ? "ok" : row.status === "attention" ? "warn" : "danger"}>{t(STATUS_LABEL[row.status])}</StatusMark>
                </td>
                <td>{row.operatorName}</td>
                <td className="mono">{formatTime(row.createdAt, lang)}</td>
                <td>{row.notes || "—"}</td>
                <td>{row.photoUrl ? <Thumb href={row.photoUrl} /> : t("photo.none")}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

function Thumb({ href }: { href: string }) {
  const { t } = useI18n();
  return (
    <a href={href} target="_blank" rel="noreferrer">
      <img className="thumb" src={href} alt="" />
      <span className="sr-only">{t("photo.alt")}</span>
    </a>
  );
}
