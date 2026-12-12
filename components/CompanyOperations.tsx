"use client";

import { useEffect, useState } from "react";
import { api, ClientError } from "@/lib/client";
import { todayJakarta } from "@/lib/dates";
import { FillDesk } from "./FillDesk";
import { MachineRunDesk } from "./MachineRunDesk";
import { useI18n } from "./Providers";
import { ErrorLine, Field } from "./ui";

export function CompanyOperations() {
  const { lang, t } = useI18n();
  const today = todayJakarta();
  const [from, setFrom] = useState(`${today.slice(0, 7)}-01`);
  const [to, setTo] = useState(today);
  const [cylinders, setCylinders] = useState("");
  const [daily, setDaily] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    document.title = `${t("ops.title")} · SWM`;
    void api<{ cylinders: number | null; daily: number | null }>("/api/oxygen-target")
      .then((result) => {
        setCylinders(result.cylinders == null ? "" : String(result.cylinders));
        setDaily(result.daily);
      })
      .catch((err: unknown) => setError(err instanceof ClientError ? err.code : "SERVER"));
  }, [t]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const value = Number(cylinders);
    if (!Number.isInteger(value) || value < 1) {
      setError("FIELDS_REQUIRED");
      return;
    }
    setPending(true);
    setError(null);
    try {
      const result = await api<{ daily: number }>("/api/oxygen-target", {
        method: "PUT",
        body: JSON.stringify({ cylinders: value }),
      });
      setDaily(result.daily);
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
        <h1 style={{ fontSize: 32, letterSpacing: "-0.02em", fontWeight: 500 }}>{t("ops.title")}</h1>
        <p className="muted">{t("ops.intro")}</p>
      </div>
      <form className="row" onSubmit={(event) => void save(event)}>
        <Field label={t("ops.monthly")} hint={daily == null ? undefined : t("ops.daily", { daily })}>
          <input className="field mono" inputMode="numeric" value={cylinders} onChange={(event) => setCylinders(event.target.value)} />
        </Field>
        <button className="btn btn-primary" type="submit" disabled={pending} style={{ alignSelf: "end" }}>
          {pending ? t("action.saving") : t("action.save")}
        </button>
      </form>
      <ErrorLine code={error} />
      <form className="row" action="/api/operations/pdf" method="get">
        <Field label={t("ops.from")} hint={t("ops.exportHint")}>
          <input className="field" type="date" name="from" required value={from} onChange={(event) => setFrom(event.target.value)} />
        </Field>
        <Field label={t("ops.to")}>
          <input className="field" type="date" name="to" required value={to} onChange={(event) => setTo(event.target.value)} />
        </Field>
        <input type="hidden" name="lang" value={lang} />
        <button className="btn btn-primary" type="submit" disabled={!from || !to || from > to} style={{ alignSelf: "end" }}>
          {t("ops.export")}
        </button>
      </form>
      <FillDesk canFile={false} embedded />
      <MachineRunDesk canFile={false} embedded />
    </div>
  );
}
