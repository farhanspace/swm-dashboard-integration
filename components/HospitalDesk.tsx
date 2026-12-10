"use client";

import { useEffect, useMemo, useState } from "react";
import { api, ClientError } from "@/lib/client";
import { formatBar, formatDate, formatTime } from "@/lib/dates";
import { GAS_LABEL } from "@/lib/labels";
import type { BatchDto, SummaryDto } from "@/lib/types";
import { Proof } from "./PhotoField";
import { useI18n } from "./Providers";
import { ErrorLine, StatusMark } from "./ui";
import { useDay } from "./useDay";

type Kind = "batch" | "summary";

export function HospitalDesk() {
  const { lang, t } = useI18n();
  const { data, error, loading, reload, setDate } = useDay();
  const [kind, setKind] = useState<Kind>("batch");
  const [selected, setSelected] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    document.title = `${t("hospital.title")} · SWM`;
  }, [t]);

  const items = useMemo(() => {
    if (!data) return [];
    const rows = kind === "batch" ? data.batches : data.summaries;
    return [...rows].sort((a, b) => {
      if (a.verified !== b.verified) return a.verified ? 1 : -1;
      return a.createdAt.localeCompare(b.createdAt);
    });
  }, [data, kind]);

  const item = items.find((row) => row.id === selected) ?? items[0] ?? null;

  useEffect(() => {
    setChecked(Boolean(item?.verified));
    setNote(item?.verificationNote ?? "");
    if (item && item.id !== selected) setSelected(item.id);
  }, [item, selected]);

  const pending = (data?.batches.filter((row) => !row.verified).length ?? 0) + (data?.summaries.filter((row) => !row.verified).length ?? 0);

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

  const events = data.events.filter((row) => row.targetId === item?.id);

  async function save(next: boolean) {
    if (!item) return;
    setChecked(next);
    setSaving(true);
    setFormError(null);
    try {
      await api("/api/verify", {
        method: "POST",
        body: JSON.stringify({
          targetType: kind,
          targetId: item.id,
          verified: next,
          note,
        }),
      });
      await reload();
    } catch (err) {
      setChecked(item.verified);
      setFormError(err instanceof ClientError ? err.code : "SERVER");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="stack">
      <div className="spread">
        <div>
          <p className="kicker">
            <span className="mono">{formatDate(data.date, lang)}</span>
          </p>
          <h1 className="figure">
            <span className="sr-only">{t("hospital.waitingLabel")} </span>
            {pending}
          </h1>
          <p>{t("hospital.waitingLabel")}</p>
        </div>
        <label className="field-block" style={{ width: 180 }}>
          <span className="field-label">{t("common.date")}</span>
          <input className="field" type="date" max={data.today} value={data.date} onChange={(event) => event.target.value && setDate(event.target.value)} />
        </label>
      </div>

      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={kind === "batch"} onClick={() => { setKind("batch"); setSelected(null); }}>
          {t("hospital.batches")}
        </button>
        <button type="button" role="tab" aria-selected={kind === "summary"} onClick={() => { setKind("summary"); setSelected(null); }}>
          {t("hospital.summaries")}
        </button>
      </div>

      {items.length === 0 ? <p className="banner">{t("empty.records")}</p> : null}

      {items.length > 0 ? (
        <div className="verify-grid">
          <div>
            <p className="kicker" style={{ marginBottom: 8 }}>{t("hospital.queue")}</p>
            <div className="queue" role="listbox" aria-label={t("hospital.queue")}>
              {items.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  role="option"
                  aria-selected={item?.id === row.id}
                  className={item?.id === row.id ? "is-current" : undefined}
                  onClick={() => setSelected(row.id)}
                >
                  <span className="spread">
                    <strong>{labelFor(row, kind, t)}</strong>
                    <StatusMark tone={row.verified ? "ok" : "warn"}>{row.verified ? t("status.verifiedRs") : t("status.pendingRs")}</StatusMark>
                  </span>
                  <span className="muted mono" style={{ display: "block", marginTop: 4 }}>
                    {t(row.shift === 1 ? "shift.1" : "shift.2")} · {formatTime(row.createdAt, lang)}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {item ? (
            <article className="panel stack">
              <Proof url={item.photoUrl} />
              <dl className="facts">
                <div>
                  <dt>{t("common.shift")}</dt>
                  <dd>{item.shift === 1 ? t("shift.1") : t("shift.2")}</dd>
                </div>
                <div>
                  <dt>{t("hospital.operator")}</dt>
                  <dd>{item.operatorName}</dd>
                </div>
                <div>
                  <dt>{t("hospital.logged")}</dt>
                  <dd className="mono">{formatTime(item.createdAt, lang)}</dd>
                </div>
                {"pressureBar" in item ? (
                  <div>
                    <dt>{t("hospital.pressure")}</dt>
                    <dd className="mono">{formatBar(item.pressureBar)} bar</dd>
                  </div>
                ) : (
                  <div>
                    <dt>{t("company.cylindersLabel")}</dt>
                    <dd className="mono">{item.totalCylinders}</dd>
                  </div>
                )}
                {"serials" in item ? (
                  <div className="wide">
                    <dt>{t("hospital.serials")}</dt>
                    <dd className="mono">{item.serials.join(" · ")}</dd>
                  </div>
                ) : null}
                {"gasType" in item ? (
                  <div>
                    <dt>{t("operator.gas")}</dt>
                    <dd>{t(GAS_LABEL[item.gasType])}</dd>
                  </div>
                ) : (
                  <div>
                    <dt>{t("company.batches")}</dt>
                    <dd className="mono">{item.totalBatches}</dd>
                  </div>
                )}
                {item.notes ? (
                  <div className="wide">
                    <dt>{t("common.notes")}</dt>
                    <dd>{item.notes}</dd>
                  </div>
                ) : null}
              </dl>

              <ErrorLine code={formError} />
              <label className="check">
                <input type="checkbox" checked={checked} disabled={saving || !data.permissions.verify} onChange={(event) => void save(event.target.checked)} />
                <span>{t("hospital.verifyLabel")}</span>
              </label>
              <label className="field-block">
                <span className="field-label">{t("hospital.note")}</span>
                <textarea className="field" value={note} onChange={(event) => setNote(event.target.value)} />
                <span className="field-hint">{t("hospital.noteHint")}</span>
              </label>
              {item.verified ? (
                <button type="button" className="btn" disabled={saving} onClick={() => void save(true)}>
                  {saving ? t("action.saving") : t("hospital.saveNote")}
                </button>
              ) : null}
              {item.verified && item.verifiedByName ? (
                <p className="muted">
                  {item.verifiedByName} · <span className="mono">{formatTime(item.verifiedAt, lang)}</span>
                </p>
              ) : null}

              <div>
                <h2 style={{ fontSize: 16, fontWeight: 500 }}>{t("hospital.log")}</h2>
                {events.length === 0 ? <p className="muted">{t("empty.events")}</p> : null}
                <ul className="log">
                  {events.map((event) => (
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
            </article>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function labelFor(row: BatchDto | SummaryDto, kind: Kind, t: (key: "operator.step.summary" | "company.col.batch", vars?: Record<string, string | number>) => string) {
  if (kind === "summary") return t("operator.step.summary");
  const batch = row as BatchDto;
  return `${t("company.col.batch")} ${String(batch.batchNumber).padStart(2, "0")}`;
}
