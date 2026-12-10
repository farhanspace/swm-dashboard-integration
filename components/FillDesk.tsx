"use client";

import { useEffect, useState } from "react";
import { api, ClientError } from "@/lib/client";
import { formatDate, todayJakarta } from "@/lib/dates";
import { useI18n } from "./Providers";
import { ErrorLine, Field } from "./ui";

type Report = {
  id: string;
  workDate: string;
  startTime: string;
  endTime: string;
  cylinderCount: number;
  shift: number;
  notes: string;
  operatorName: string;
};

export function FillDesk({ canFile, embedded = false }: { canFile: boolean; embedded?: boolean }) {
  const { lang, t } = useI18n();
  const [reports, setReports] = useState<Report[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [count, setCount] = useState("");
  const [shift, setShift] = useState("");
  const [notes, setNotes] = useState("");
  const today = todayJakarta();

  async function load() {
    const result = await api<{ reports: Report[] }>("/api/fill-reports");
    setReports(result.reports);
  }

  useEffect(() => {
    if (!embedded) document.title = `${t("fill.title")} · SWM`;
    void load().catch((err: unknown) => setError(err instanceof ClientError ? err.code : "SERVER"));
  }, [embedded, t]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const cylinderCount = Number(count);
    if (!startTime || !endTime || !shift || !notes.trim() || !Number.isInteger(cylinderCount) || cylinderCount < 1) {
      setError("FIELDS_REQUIRED");
      return;
    }
    if (endTime <= startTime) {
      setError("END_BEFORE_START");
      return;
    }
    setPending(true);
    setError(null);
    try {
      await api("/api/fill-reports", {
        method: "POST",
        body: JSON.stringify({ startTime, endTime, cylinderCount, shift: Number(shift), notes: notes.trim() }),
      });
      setStartTime("");
      setEndTime("");
      setCount("");
      setShift("");
      setNotes("");
      await load();
      window.dispatchEvent(new Event("swm-warnings"));
    } catch (err) {
      setError(err instanceof ClientError ? err.code : "SERVER");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="stack">
      <div>
        {embedded ? (
          <h2 style={{ fontSize: 22, fontWeight: 500 }}>{t("fill.title")}</h2>
        ) : (
          <h1 style={{ fontSize: 32, letterSpacing: "-0.02em", fontWeight: 500 }}>{t("fill.title")}</h1>
        )}
        <p className="muted">{t("fill.intro")}</p>
      </div>
      <ErrorLine code={error} />
      {canFile ? (
        <form className="stack" onSubmit={(event) => void save(event)}>
          <Field label={t("fill.date")}>
            <input className="field" value={formatDate(today, lang)} readOnly />
          </Field>
          <div className="form-grid">
            <Field label={t("fill.start")}>
              <input className="field" type="time" required value={startTime} onChange={(event) => setStartTime(event.target.value)} />
            </Field>
            <Field label={t("fill.end")}>
              <input className="field" type="time" required value={endTime} onChange={(event) => setEndTime(event.target.value)} />
            </Field>
            <Field label={t("fill.count")}>
              <input className="field mono" inputMode="numeric" required value={count} onChange={(event) => setCount(event.target.value)} />
            </Field>
            <Field label={t("common.shift")}>
              <select className="field" required value={shift} onChange={(event) => setShift(event.target.value)}>
                <option value="">{t("fill.choose")}</option>
                <option value="1">{t("shift.1")}</option>
                <option value="2">{t("shift.2")}</option>
              </select>
            </Field>
          </div>
          <Field label={t("fill.notes")}>
            <textarea className="field" required value={notes} onChange={(event) => setNotes(event.target.value)} />
          </Field>
          <button className="btn btn-primary" type="submit" disabled={pending} style={{ alignSelf: "start" }}>
            {pending ? t("action.saving") : t("action.save")}
          </button>
        </form>
      ) : null}
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>{t("fill.date")}</th>
              <th>{t("fill.start")}</th>
              <th>{t("fill.end")}</th>
              <th>{t("fill.count")}</th>
              <th>{t("common.shift")}</th>
              <th>{t("fill.notes")}</th>
              <th>{t("company.col.operator")}</th>
            </tr>
          </thead>
          <tbody>
            {reports.length === 0 ? (
              <tr>
                <td colSpan={7}>{t("empty.table")}</td>
              </tr>
            ) : (
              reports.map((row) => (
                <tr key={row.id}>
                  <td className="mono">{row.workDate}</td>
                  <td className="mono">{row.startTime}</td>
                  <td className="mono">{row.endTime}</td>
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
