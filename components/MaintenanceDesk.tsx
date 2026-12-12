"use client";

import { useEffect, useState } from "react";
import { api, ClientError } from "@/lib/client";
import { formatDate } from "@/lib/dates";
import type { HpPart, KitCode } from "@/lib/hp180";
import { useI18n } from "./Providers";
import { ErrorLine } from "./ui";

type ServiceStatus = "now" | "soon" | "later";

type Plan = {
  fillerHours: number | null;
  compressorHours: number | null;
  workDate: string | null;
  operatorName: string | null;
  service: { mark: number; kit: KitCode; reference: string; remaining: number | null; status: ServiceStatus };
  parts: HpPart[];
  inspect: HpPart[];
  cycle: { mark: number; kit: KitCode; reference: string }[];
};

export function MaintenanceDesk() {
  const { lang, t } = useI18n();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title = `${t("maint.title")} · SWM`;
    void api<Plan>("/api/maintenance")
      .then(setPlan)
      .catch((err: unknown) => setError(err instanceof ClientError ? err.code : "SERVER"));
  }, [t]);

  const statusLabel = plan ? t(plan.service.status === "now" ? "maint.now" : plan.service.status === "soon" ? "maint.soon" : "maint.later") : "";
  const statusColor = plan?.service.status === "now" ? "var(--danger)" : plan?.service.status === "soon" ? "var(--warn)" : "var(--ok)";

  return (
    <div className="stack">
      <div>
        <h1 style={{ fontSize: 32, letterSpacing: "-0.02em", fontWeight: 500 }}>{t("maint.title")}</h1>
        <p className="muted">{t("maint.intro")}</p>
      </div>
      <ErrorLine code={error} />
      {plan ? (
        <>
          <div className="row">
            <p>
              <span className="field-label">{t("maint.hours")}</span>
              <strong className="mono" style={{ display: "block", fontSize: 28, fontWeight: 500 }}>
                {plan.fillerHours == null ? "—" : plan.fillerHours}
              </strong>
            </p>
            <p>
              <span className="field-label">{t("maint.compressor")}</span>
              <strong className="mono" style={{ display: "block", fontSize: 28, fontWeight: 500 }}>
                {plan.compressorHours == null ? "—" : plan.compressorHours}
              </strong>
            </p>
          </div>
          <p className="muted">
            {plan.workDate && plan.operatorName
              ? t("maint.reading", { date: formatDate(plan.workDate, lang), name: plan.operatorName })
              : t("maint.none")}
          </p>
          <section className="stack">
            <h2 style={{ fontSize: 22, fontWeight: 500 }}>{t("maint.next")}</h2>
            <p>
              <span className="mono">{plan.service.mark}</span>
              {" · "}
              {t("maint.reference", { code: plan.service.kit, reference: plan.service.reference })}
            </p>
            {plan.fillerHours != null ? (
              <p>
                <span style={{ display: "inline-block", width: 8, height: 8, borderRadius: 99, background: statusColor, marginRight: 8 }} />
                {statusLabel}
                {plan.service.remaining != null
                  ? ` · ${t(plan.service.remaining < 0 ? "maint.overdue" : "maint.remaining", { hours: Math.abs(plan.service.remaining) })}`
                  : ""}
              </p>
            ) : null}
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>{t("maint.part")}</th>
                    <th className="num">{t("maint.qty")}</th>
                  </tr>
                </thead>
                <tbody>
                  {plan.parts.map((part) => (
                    <tr key={part.nameEn}>
                      <td>
                        <span className="muted">{lang === "id" ? part.groupId : part.groupEn}</span>
                        <br />
                        {lang === "id" ? part.nameId : part.nameEn}
                      </td>
                      <td className="num mono">{part.qty}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {plan.inspect.map((part) => (
              <p key={part.nameEn}>
                {t("maint.inspect")}: {lang === "id" ? part.nameId : part.nameEn}
              </p>
            ))}
          </section>
          <section className="stack">
            <h2 style={{ fontSize: 22, fontWeight: 500 }}>{t("maint.cycle")}</h2>
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th className="num">{t("maint.mark")}</th>
                    <th>Kit</th>
                    <th>{t("maint.kitRef")}</th>
                  </tr>
                </thead>
                <tbody>
                  {plan.cycle.map((item) => (
                    <tr key={item.mark}>
                      <td className="num mono">{item.mark}</td>
                      <td>{item.kit}{item.mark === plan.service.mark ? ` · ${statusLabel}` : ""}</td>
                      <td className="mono">{item.reference}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <p className="muted">{t("maint.heat")}</p>
          <p className="muted">{t("maint.source")}</p>
        </>
      ) : null}
    </div>
  );
}
