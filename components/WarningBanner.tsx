"use client";

import { useEffect, useState } from "react";
import { api, ClientError } from "@/lib/client";
import { formatDate } from "@/lib/dates";
import type { WarningItem } from "@/lib/warnings";
import { useI18n } from "./Providers";

export function WarningBanner() {
  const { lang, t } = useI18n();
  const [warnings, setWarnings] = useState<WarningItem[]>([]);
  const [canDismiss, setCanDismiss] = useState(false);
  const [pending, setPending] = useState<string | null>(null);

  async function load() {
    const result = await api<{ warnings: WarningItem[]; canDismiss: boolean }>("/api/warnings");
    setWarnings(result.warnings);
    setCanDismiss(result.canDismiss);
  }

  useEffect(() => {
    void load().catch(() => setWarnings([]));
    const refresh = () => void load().catch(() => setWarnings([]));
    window.addEventListener("swm-warnings", refresh);
    return () => window.removeEventListener("swm-warnings", refresh);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("has-warnings", warnings.length > 0);
    return () => document.documentElement.classList.remove("has-warnings");
  }, [warnings.length]);

  async function dismiss(key: string) {
    setPending(key);
    try {
      await api("/api/warnings/dismiss", { method: "POST", body: JSON.stringify({ key }) });
      await load();
    } catch {
      setPending(null);
    }
  }

  if (warnings.length === 0) return null;

  return (
    <div className="warning-dock no-print">
      {warnings.map((warning) => (
        <div key={warning.key} className="warning" role="status">
          <p>
            {warning.kind === "oxygen"
              ? t("warn.oxygen", {
                  date: formatDate(warning.date ?? "", lang),
                  filled: warning.filled ?? 0,
                  target: warning.dailyTarget ?? 0,
                })
              : warning.kind === "compressor"
                ? t("warn.compressor", { hours: warning.hours ?? 0, due: warning.serviceAt ?? 0 })
                : t("warn.filler", { hours: warning.hours ?? 0, due: warning.serviceAt ?? 0 })}
          </p>
          {canDismiss ? (
            <button type="button" className="btn" disabled={pending === warning.key} onClick={() => void dismiss(warning.key)}>
              {t("warn.dismiss")}
            </button>
          ) : (
            <p className="field-hint">{t("warn.companyOnly")}</p>
          )}
        </div>
      ))}
    </div>
  );
}
