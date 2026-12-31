"use client";

import { useEffect, useState } from "react";
import { api, ClientError } from "@/lib/client";
import { formatTime, todayJakarta } from "@/lib/dates";
import { shiftKey } from "@/lib/shifts";
import { useI18n } from "./Providers";
import { ErrorLine, Field, StatusMark } from "./ui";

type MonthData = {
  month: string;
  today: string;
  verified: boolean;
  verifiedByName: string | null;
  verifiedAt: string | null;
  note: string;
  recapUrl: string | null;
  stats: { reports: number; cylinders: number; days: number; batches: number; summaries: number };
  reports: {
    id: string;
    workDate: string;
    startTime: string;
    endTime: string;
    cylinders: number;
    shift: number;
    notes: string;
    operatorName: string;
    verified: boolean;
  }[];
};

export function ValidationDesk() {
  const { lang, t } = useI18n();
  const [month, setMonth] = useState(todayJakarta().slice(0, 7));
  const [data, setData] = useState<MonthData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [recapPending, setRecapPending] = useState(false);

  async function load(nextMonth = month) {
    setLoading(true);
    setError(null);
    try {
      setData(await api<MonthData>(`/api/month-validation?month=${nextMonth}`));
    } catch (err) {
      setError(err instanceof ClientError ? err.code : "SERVER");
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    document.title = `${t("validation.title")} · SWM`;
    void load(month);
  }, [t, month]);

  async function mark(id: string, verified: boolean) {
    if (!data) return;
    setPendingId(id);
    setError(null);
    try {
      await api("/api/fill-reports/verify", { method: "POST", body: JSON.stringify({ id, verified }) });
      setData({
        ...data,
        reports: data.reports.map((row) => (row.id === id ? { ...row, verified } : row)),
      });
    } catch (err) {
      setError(err instanceof ClientError ? err.code : "SERVER");
    } finally {
      setPendingId(null);
    }
  }

  async function makeRecap() {
    setRecapPending(true);
    setError(null);
    try {
      const result = await api<{ recapUrl: string | null }>("/api/month-recap", {
        method: "POST",
        body: JSON.stringify({ month, action: "generate" }),
      });
      if (data) setData({ ...data, recapUrl: result.recapUrl });
    } catch (err) {
      setError(err instanceof ClientError ? err.code : "SERVER");
    } finally {
      setRecapPending(false);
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
      <div>
        <h1 style={{ fontSize: 32, letterSpacing: "-0.02em", fontWeight: 500 }}>{t("validation.title")}</h1>
        <p className="muted">{t("validation.intro")}</p>
      </div>

      <ul className="fact-row">
        <li>
          <strong className="mono">{data.stats.cylinders}</strong>
          <span>{t("hospital.monthCylinders")}</span>
          <div className="fact-month">
            <Field label={t("validation.month")}>
              <input
                className="field"
                type="month"
                max={data.today.slice(0, 7)}
                value={month}
                onChange={(event) => event.target.value && setMonth(event.target.value)}
              />
            </Field>
          </div>
        </li>
        <li>
          <strong className="mono">{data.stats.reports}</strong>
          <span>{t("hospital.monthReports")}</span>
        </li>
        <li>
          <StatusMark tone={data.verified ? "ok" : "warn"}>
            {data.verified ? t("status.verifiedRs") : t("status.pendingRs")}
          </StatusMark>
          <span className="muted" style={{ display: "block", fontSize: 12 }}>
            {data.verifiedByName ?? t("validation.hospital")}
            {data.verifiedAt ? ` · ${formatTime(data.verifiedAt, lang)}` : ""}
          </span>
        </li>
      </ul>

      {data.note ? <p className="muted">{data.note}</p> : null}
      <ErrorLine code={error} />

      <section className="stack">
        <h2 style={{ fontSize: 22, fontWeight: 500 }}>{t("validation.recap")}</h2>
        <p className="muted">{t("validation.recapHint")}</p>
        <button type="button" className="btn btn-primary" disabled={recapPending} onClick={() => void makeRecap()} style={{ alignSelf: "start" }}>
          {recapPending ? t("action.saving") : t("validation.makeRecap")}
        </button>
        {data.recapUrl ? (
          <iframe className="pdf-frame" title={t("validation.recap")} src={data.recapUrl} />
        ) : (
          <p className="banner" role="status">{t("validation.recapEmpty")}</p>
        )}
      </section>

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
              <th>{t("validation.column")}</th>
            </tr>
          </thead>
          <tbody>
            {data.reports.length === 0 ? (
              <tr>
                <td colSpan={8}>{t("empty.table")}</td>
              </tr>
            ) : (
              data.reports.map((row) => (
                <tr key={row.id}>
                  <td className="mono">{row.workDate}</td>
                  <td>{t(shiftKey(row.shift))}</td>
                  <td className="mono">{row.startTime}</td>
                  <td className="mono">{row.endTime}</td>
                  <td className="num mono">{row.cylinders}</td>
                  <td>{row.operatorName}</td>
                  <td>{row.notes}</td>
                  <td>
                    <div className="verify-pair">
                      <label>
                        <input
                          type="checkbox"
                          checked={row.verified}
                          disabled={pendingId === row.id}
                          onChange={() => void mark(row.id, true)}
                        />
                        {t("validation.verified")}
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          checked={!row.verified}
                          disabled={pendingId === row.id}
                          onChange={() => void mark(row.id, false)}
                        />
                        {t("validation.unverified")}
                      </label>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
