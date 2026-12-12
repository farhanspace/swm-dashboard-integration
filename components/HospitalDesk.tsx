"use client";

import { useEffect, useState } from "react";
import { api, ClientError } from "@/lib/client";
import { formatTime, todayJakarta } from "@/lib/dates";
import { useI18n } from "./Providers";
import { ErrorLine, Field, StatusMark } from "./ui";

type MonthReport = {
  id: string;
  workDate: string;
  startTime: string;
  endTime: string;
  cylinders: number;
  shift: number;
  notes: string;
  operatorName: string;
};

type MonthData = {
  month: string;
  today: string;
  verified: boolean;
  verifiedByName: string | null;
  verifiedAt: string | null;
  note: string;
  canVerify: boolean;
  stats: { reports: number; cylinders: number; days: number; batches: number; summaries: number };
  reports: MonthReport[];
  events: { id: string; action: "verified" | "revoked"; note: string | null; actorName: string; createdAt: string }[];
};

export function HospitalDesk() {
  const { lang, t } = useI18n();
  const [month, setMonth] = useState(todayJakarta().slice(0, 7));
  const [data, setData] = useState<MonthData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  async function load(nextMonth = month) {
    setLoading(true);
    setError(null);
    try {
      const result = await api<MonthData>(`/api/month-validation?month=${nextMonth}`);
      setData(result);
      setChecked(result.verified);
      setNote(result.note);
    } catch (err) {
      setError(err instanceof ClientError ? err.code : "SERVER");
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    document.title = `${t("hospital.title")} · SWM`;
    void load(month);
  }, [t, month]);

  async function save(next: boolean) {
    if (!data?.canVerify) return;
    setChecked(next);
    setSaving(true);
    setError(null);
    try {
      await api("/api/verify", {
        method: "POST",
        body: JSON.stringify({ month, verified: next, note }),
      });
      await load(month);
    } catch (err) {
      setChecked(Boolean(data?.verified));
      setError(err instanceof ClientError ? err.code : "SERVER");
    } finally {
      setSaving(false);
    }
  }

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
        <button type="button" className="btn" onClick={() => void load()}>
          {t("action.retry")}
        </button>
      </div>
    );
  }

  return (
    <div className="stack" style={{ opacity: loading ? 0.72 : 1 }}>
      <div className="spread">
        <div>
          <h1 style={{ fontSize: 32, letterSpacing: "-0.02em", fontWeight: 500 }}>{t("hospital.title")}</h1>
          <p className="muted">{t("hospital.monthIntro")}</p>
        </div>
        <Field label={t("hospital.month")}>
          <input
            className="field"
            type="month"
            max={data.today.slice(0, 7)}
            value={month}
            onChange={(event) => event.target.value && setMonth(event.target.value)}
          />
        </Field>
      </div>

      <ul className="fact-row">
        <li>
          <strong className="mono">{data.stats.cylinders}</strong>
          <span>{t("hospital.monthCylinders")}</span>
        </li>
        <li>
          <strong className="mono">{data.stats.reports}</strong>
          <span>{t("hospital.monthReports")}</span>
        </li>
        <li>
          <strong className="mono">{data.stats.days}</strong>
          <span>{t("hospital.monthDays")}</span>
        </li>
        <li>
          <StatusMark tone={data.verified ? "ok" : "warn"}>{data.verified ? t("status.verifiedRs") : t("status.pendingRs")}</StatusMark>
        </li>
      </ul>

      <article className="panel stack">
        <ErrorLine code={error} />
        <label className="check">
          <input
            type="checkbox"
            checked={checked}
            disabled={saving || !data.canVerify}
            onChange={(event) => void save(event.target.checked)}
          />
          <span>{t("hospital.verifyMonth")}</span>
        </label>
        <label className="field-block">
          <span className="field-label">{t("hospital.note")}</span>
          <textarea className="field" value={note} onChange={(event) => setNote(event.target.value)} disabled={!data.canVerify} />
          <span className="field-hint">{t("hospital.noteHint")}</span>
        </label>
        {data.verified ? (
          <button type="button" className="btn" disabled={saving || !data.canVerify} onClick={() => void save(true)}>
            {saving ? t("action.saving") : t("hospital.saveNote")}
          </button>
        ) : null}
        {data.verified && data.verifiedByName ? (
          <p className="muted">
            {data.verifiedByName} · <span className="mono">{formatTime(data.verifiedAt, lang)}</span>
          </p>
        ) : null}
      </article>

      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>{t("fill.date")}</th>
              <th>{t("common.shift")}</th>
              <th>{t("fill.start")}</th>
              <th>{t("fill.end")}</th>
              <th className="num">{t("fill.count")}</th>
              <th>{t("hospital.operator")}</th>
              <th>{t("fill.notes")}</th>
            </tr>
          </thead>
          <tbody>
            {data.reports.length === 0 ? (
              <tr>
                <td colSpan={7}>{t("empty.table")}</td>
              </tr>
            ) : (
              data.reports.map((row) => (
                <tr key={row.id}>
                  <td className="mono">{row.workDate}</td>
                  <td>{row.shift === 1 ? t("shift.1") : t("shift.2")}</td>
                  <td className="mono">{row.startTime}</td>
                  <td className="mono">{row.endTime}</td>
                  <td className="num mono">{row.cylinders}</td>
                  <td>{row.operatorName}</td>
                  <td>{row.notes}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div>
        <h2 style={{ fontSize: 16, fontWeight: 500 }}>{t("hospital.log")}</h2>
        {data.events.length === 0 ? <p className="muted">{t("empty.events")}</p> : null}
        <ul className="log">
          {data.events.map((event) => (
            <li key={event.id}>
              <span className="mono">{formatTime(event.createdAt, lang)}</span>
              <span>
                {event.actorName} {event.action === "verified" ? t("hospital.verifiedAction") : t("hospital.revokedAction")}
              </span>
              {event.note ? <span className="muted">{event.note}</span> : null}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
