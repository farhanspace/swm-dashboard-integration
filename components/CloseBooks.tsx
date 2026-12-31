"use client";

import { useEffect, useState } from "react";
import { api, ClientError } from "@/lib/client";
import { formatDate, todayJakarta } from "@/lib/dates";
import { useI18n } from "./Providers";
import { DateField } from "./DateField";
import { ErrorLine, Field } from "./ui";

export function CloseBooks({
  closedThrough,
  onChanged,
}: {
  closedThrough: string | null;
  onChanged: () => void;
}) {
  const { lang, t } = useI18n();
  const [through, setThrough] = useState(closedThrough ?? todayJakarta());
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (closedThrough) setThrough(closedThrough);
  }, [closedThrough]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      await api("/api/finance/close", { method: "POST", body: JSON.stringify({ through }) });
      onChanged();
    } catch (err) {
      setError(err instanceof ClientError ? err.code : "SERVER");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="panel stack" onSubmit={(event) => void save(event)}>
      <h2 style={{ fontSize: 22, fontWeight: 500, letterSpacing: "-0.02em" }}>{t("finance.closeTitle")}</h2>
      <p className="muted">{t("finance.closeIntro")}</p>
      <p className="field-hint">{closedThrough ? t("finance.closed", { date: formatDate(closedThrough, lang) }) : t("finance.openBooks")}</p>
      <ErrorLine code={error} />
      <Field label={t("finance.closeDate")}>
        <DateField required min={closedThrough ?? undefined} value={through} onChange={(value) => value && setThrough(value)} />
      </Field>
      <button className="btn btn-primary" type="submit" disabled={pending} style={{ alignSelf: "start" }}>
        {pending ? t("action.saving") : t("finance.closeAction")}
      </button>
    </form>
  );
}
