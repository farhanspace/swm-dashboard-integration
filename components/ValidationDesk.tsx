"use client";

import { useEffect } from "react";
import { formatDate, formatTime } from "@/lib/dates";
import { GAS_LABEL } from "@/lib/labels";
import { useI18n } from "./Providers";
import { ErrorLine, StatusMark } from "./ui";
import { useDay } from "./useDay";

export function ValidationDesk() {
  const { lang, t } = useI18n();
  const { data, error, loading, reload, setDate } = useDay();

  useEffect(() => {
    document.title = `${t("validation.title")} · SWM`;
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

  const waitingOperator = data.batches.filter((row) => !row.operatorValidated).length;
  const waitingHospital = data.batches.filter((row) => !row.verified).length;

  return (
    <div className="stack" style={{ opacity: loading ? 0.72 : 1 }}>
      <div className="spread">
        <div>
          <h1 style={{ fontSize: 32, letterSpacing: "-0.02em", fontWeight: 500 }}>{t("validation.title")}</h1>
          <p className="muted">{t("validation.intro")}</p>
        </div>
        <label className="field-block" style={{ width: 180 }}>
          <span className="field-label">{t("common.date")}</span>
          <input className="field" type="date" max={data.today} value={data.date} onChange={(event) => event.target.value && setDate(event.target.value)} />
        </label>
      </div>
      <ul className="fact-row">
        <li>
          <strong>{waitingOperator}</strong>
          <span>{t("status.operatorPending")}</span>
        </li>
        <li>
          <strong>{waitingHospital}</strong>
          <span>{t("status.pendingRs")}</span>
        </li>
      </ul>
      <div className="table-wrap">
        <table className="data">
          <caption className="sr-only">{formatDate(data.date, lang)}</caption>
          <thead>
            <tr>
              <th>{t("company.col.batch")}</th>
              <th>{t("company.col.gas")}</th>
              <th>{t("company.col.serials")}</th>
              <th>{t("validation.operator")}</th>
              <th>{t("validation.hospital")}</th>
            </tr>
          </thead>
          <tbody>
            {data.batches.length === 0 ? (
              <tr>
                <td colSpan={5}>{t("empty.table")}</td>
              </tr>
            ) : (
              data.batches.map((row) => (
                <tr key={row.id}>
                  <td className="mono">
                    {t(row.shift === 1 ? "shift.1" : "shift.2")} · {String(row.batchNumber).padStart(2, "0")}
                  </td>
                  <td>{t(GAS_LABEL[row.gasType])}</td>
                  <td className="mono">{row.serials.join(" · ")}</td>
                  <td>
                    <StatusMark tone={row.operatorValidated ? "ok" : "warn"}>
                      {row.operatorValidated ? t("status.operatorOk") : t("status.operatorPending")}
                    </StatusMark>
                    <span className="muted" style={{ display: "block", fontSize: 12 }}>
                      {row.operatorName}
                      {row.operatorValidatedAt ? ` · ${formatTime(row.operatorValidatedAt, lang)}` : ""}
                    </span>
                  </td>
                  <td>
                    <StatusMark tone={row.verified ? "ok" : "warn"}>
                      {row.verified ? t("status.verifiedRs") : t("status.pendingRs")}
                    </StatusMark>
                    <span className="muted" style={{ display: "block", fontSize: 12 }}>
                      {row.verifiedByName ?? "—"}
                      {row.verifiedAt ? ` · ${formatTime(row.verifiedAt, lang)}` : ""}
                    </span>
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
