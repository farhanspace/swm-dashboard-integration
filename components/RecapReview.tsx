"use client";

import { useEffect, useState } from "react";
import { api, ClientError } from "@/lib/client";
import { useI18n } from "./Providers";
import { ErrorLine } from "./ui";

type Recap = {
  recapUrl: string | null;
  recapSentAt: string | null;
  canSend: boolean;
};

export function RecapReview({ month, hospital }: { month: string; hospital: boolean }) {
  const { t } = useI18n();
  const [recap, setRecap] = useState<Recap | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;
    setRecap(null);
    setError(null);
    void api<Recap>(`/api/month-recap?month=${encodeURIComponent(month)}`)
      .then((result) => {
        if (active) setRecap(result);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof ClientError ? err.code : "SERVER");
      });
    return () => {
      active = false;
    };
  }, [month]);

  async function send() {
    setPending(true);
    setError(null);
    try {
      setRecap(
        await api<Recap>("/api/month-recap", {
          method: "POST",
          body: JSON.stringify({ month, action: "send" }),
        }),
      );
    } catch (err) {
      setError(err instanceof ClientError ? err.code : "SERVER");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="stack">
      <h2 style={{ fontSize: 22, fontWeight: 500 }}>{t("validation.recap")}</h2>
      <ErrorLine code={error} />
      {!recap && !error ? <p role="status">{t("contract.loading")}</p> : null}
      {recap && !recap.recapUrl ? (
        <p className="banner" role="status">
          {hospital ? t("validation.recapWaiting") : t("validation.recapEmpty")}
        </p>
      ) : null}
      {recap?.recapUrl ? (
        <>
          <p className="muted">{hospital || recap.recapSentAt ? t("validation.recapSent") : t("validation.recapReview")}</p>
          <iframe className="pdf-frame" title={t("validation.recap")} src={recap.recapUrl} />
          {!hospital && recap.canSend ? (
            <button type="button" className="btn btn-primary" disabled={pending} onClick={() => void send()} style={{ alignSelf: "start" }}>
              {pending ? t("action.saving") : t("validation.sendRs")}
            </button>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
