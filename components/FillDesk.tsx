"use client";

import { useEffect, useState } from "react";
import { api, ClientError } from "@/lib/client";
import { todayJakarta } from "@/lib/dates";
import { shiftKey } from "@/lib/shifts";
import { DateField } from "./DateField";
import { MachineDutyNotice, type MachineDuty } from "./MachineDutyNotice";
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

const COUNTS = ["0", "1", "2", "3", "4", "5"];

export function FillDesk({ canFile, embedded = false }: { canFile: boolean; embedded?: boolean }) {
  const { t } = useI18n();
  const [reports, setReports] = useState<Report[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [count6, setCount6] = useState("");
  const [count1, setCount1] = useState("");
  const [shift, setShift] = useState("");
  const [notes, setNotes] = useState("");
  const [duty, setDuty] = useState<MachineDuty | null>(null);
  const today = todayJakarta();
  const [date, setDate] = useState(today);

  async function load(nextDate = date) {
    const result = await api<{ reports: Report[] }>(`/api/fill-reports?date=${nextDate}`);
    setReports(result.reports);
  }

  useEffect(() => {
    if (!embedded) document.title = `${t("fill.title")} · SWM`;
    void load(date).catch((err: unknown) => setError(err instanceof ClientError ? err.code : "SERVER"));
    if (canFile) {
      void api<{ duty: MachineDuty | null }>(`/api/machine-reports?date=${date}`)
        .then((result) => {
          setDuty(result.duty);
          if (result.duty) setShift(String(result.duty.shift));
        })
        .catch((err: unknown) => setError(err instanceof ClientError ? err.code : "SERVER"));
    }
  }, [canFile, date, embedded, t]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const cylinders6 = Number(count6);
    const cylinders1 = Number(count1);
    if (!startTime || !endTime || !shift || !notes.trim() || count6 === "" || count1 === "") {
      setError("FIELDS_REQUIRED");
      return;
    }
    if (cylinders6 + cylinders1 < 1) {
      setError("CYLINDERS_REQUIRED");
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
        body: JSON.stringify({ startTime, endTime, cylinders6, cylinders1, shift: Number(shift), notes: notes.trim(), workDate: date }),
      });
      setStartTime("");
      setEndTime("");
      setCount6("");
      setCount1("");
      setNotes("");
      await load(date);
      const next = await api<{ duty: MachineDuty | null }>(`/api/machine-reports?date=${date}`);
      setDuty(next.duty);
      if (next.duty) setShift(String(next.duty.shift));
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
      {canFile ? <MachineDutyNotice duty={duty} /> : null}
      {canFile && duty?.startDone ? (
        <form className="stack" onSubmit={(event) => void save(event)}>
          <Field label={t("fill.date")}>
            <DateField required max={today} value={date} onChange={(value) => value && setDate(value)} />
          </Field>
          <div className="form-grid">
            <Field label={t("fill.start")}>
              <input className="field" type="time" required value={startTime} onChange={(event) => setStartTime(event.target.value)} />
            </Field>
            <Field label={t("fill.end")}>
              <input className="field" type="time" required value={endTime} onChange={(event) => setEndTime(event.target.value)} />
            </Field>
            <Field label={t("fill.count6")}>
              <select className="field" required value={count6} onChange={(event) => setCount6(event.target.value)}>
                <option value="">{t("fill.chooseCount")}</option>
                {COUNTS.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("fill.count1")}>
              <select className="field" required value={count1} onChange={(event) => setCount1(event.target.value)}>
                <option value="">{t("fill.chooseCount")}</option>
                {COUNTS.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("common.shift")}>
              <select className="field" required value={shift} onChange={(event) => setShift(event.target.value)}>
                <option value="">{t("fill.choose")}</option>
                {duty ? <option value={String(duty.shift)}>{t(shiftKey(duty.shift))}</option> : null}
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
              <th>{t("fill.count6")}</th>
              <th>{t("fill.count1")}</th>
              <th>{t("fill.count")}</th>
              <th>{t("common.shift")}</th>
              <th>{t("fill.notes")}</th>
              <th>{t("company.col.operator")}</th>
            </tr>
          </thead>
          <tbody>
            {reports.length === 0 ? (
              <tr>
                <td colSpan={9}>{t("empty.table")}</td>
              </tr>
            ) : (
              reports.map((row) => (
                <tr key={row.id}>
                  <td className="mono">{row.workDate}</td>
                  <td className="mono">{row.startTime}</td>
                  <td className="mono">{row.endTime}</td>
                  <td className="num">{row.cylinders6}</td>
                  <td className="num">{row.cylinders1}</td>
                  <td className="num">{row.cylinderCount}</td>
                  <td>{t(shiftKey(row.shift))}</td>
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
