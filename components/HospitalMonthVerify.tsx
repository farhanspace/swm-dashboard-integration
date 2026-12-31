"use client";

import { useEffect, useState } from "react";
import { api, ClientError } from "@/lib/client";
import { formatTime } from "@/lib/dates";
import { useI18n } from "./Providers";
import { ErrorLine, StatusMark } from "./ui";

type MonthData = {
  verified: boolean;
  verifiedByName: string | null;
  verifiedAt: string | null;
  note: string;
  canVerify: boolean;
};

export function HospitalMonthVerify({ month }: { month: string }) {
  const { lang, t } = useI18n();
  const [data, setData] = useState<MonthData | null>(null);
  const [note, setNote] = useState("");
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function load() {
    setError(null);
    try {
      const result = await api<MonthData>(`/api/month-validation?month=${month}`);
      setData(result);
      setChecked(result.verified);
      setNote(result.note);
    } catch (err) {
      setData(null);
      setError(err instanceof ClientError ? err.code : "SERVER");
    }
  }

  useEffect(() => {
    void load();
  }, [month]);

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
      await load();
    } catch (err) {
      setChecked(Boolean(data?.verified));
      setError(err instanceof ClientError ? err.code : "SERVER");
    } finally {
      setSaving(false);
    }
  }

  if (!data && !error) return <p role="status">{t("common.loading")}</p>;

  return (
    <article className="panel stack">
      <div className="row">
        <StatusMark tone={data?.verified ? "ok" : "warn"}>{data?.verified ? t("status.verifiedRs") : t("status.pendingRs")}</StatusMark>
      </div>
      <ErrorLine code={error} />
      <label className="check">
        <input
          type="checkbox"
          checked={checked}
          disabled={saving || !data?.canVerify}
          onChange={(event) => void save(event.target.checked)}
        />
        <span>{t("hospital.verifyMonth")}</span>
      </label>
      <label className="field-block">
        <span className="field-label">{t("hospital.note")}</span>
        <textarea className="field" value={note} onChange={(event) => setNote(event.target.value)} disabled={!data?.canVerify} />
        <span className="field-hint">{t("hospital.noteHint")}</span>
      </label>
      {data?.verified ? (
        <button type="button" className="btn" disabled={saving || !data.canVerify} onClick={() => void save(true)}>
          {saving ? t("action.saving") : t("hospital.saveNote")}
        </button>
      ) : null}
      {data?.verified && data.verifiedByName ? (
        <p className="muted">
          {data.verifiedByName} · <span className="mono">{formatTime(data.verifiedAt, lang)}</span>
        </p>
      ) : null}
    </article>
  );
}
