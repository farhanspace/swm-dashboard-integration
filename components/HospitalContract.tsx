"use client";

import { useEffect, useRef, useState } from "react";
import { api, ClientError } from "@/lib/client";
import { formatTime, isWorkDate, todayJakarta } from "@/lib/dates";
import { ContractHeader } from "./ContractHeader";
import { HospitalMonthVerify } from "./HospitalMonthVerify";
import { RecapReview } from "./RecapReview";
import { SignaturePad, type SignaturePadHandle } from "./SignaturePad";
import { useI18n } from "./Providers";
import { ErrorLine } from "./ui";

type Contract = {
  title: string;
  hospitalName: string;
  signerName: string;
  signedAt: string | null;
  sourceUrl: string | null;
  signedPdfUrl: string | null;
};

export function HospitalContract() {
  const { lang, t } = useI18n();
  const [month, setMonth] = useState(() => todayJakarta().slice(0, 7));
  const pad = useRef<SignaturePadHandle>(null);
  const [contract, setContract] = useState<Contract | null>();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const validMonth = isWorkDate(`${month}-01`);
  const path = `/api/contract?month=${encodeURIComponent(month)}`;

  useEffect(() => {
    if (!validMonth) return;
    let active = true;
    void api<{ contract: Contract | null }>(path)
      .then((result) => { if (active) setContract(result.contract); })
      .catch((err: unknown) => { if (active) setError(err instanceof ClientError ? err.code : "SERVER"); });
    return () => { active = false; };
  }, [path, validMonth]);

  function changeMonth(value: string) {
    if (value === month) return;
    setContract(undefined);
    setError(null);
    setMonth(value);
  }

  async function save() {
    const png = pad.current?.exportPng();
    if (!png) {
      setError("SIGNATURE_EMPTY");
      return;
    }
    setPending(true);
    setError(null);
    try {
      const signed = await api<Pick<Contract, "signedAt" | "signedPdfUrl">>("/api/contract/sign", {
        method: "POST",
        body: JSON.stringify({ month, png }),
      });
      if (contract) setContract({ ...contract, signedAt: signed.signedAt, signedPdfUrl: signed.signedPdfUrl });
    } catch (err) {
      setError(err instanceof ClientError ? err.code : "SERVER");
    } finally {
      setPending(false);
    }
  }

  async function redraw() {
    setPending(true);
    setError(null);
    try {
      await api(`/api/contract/sign?month=${month}`, { method: "DELETE" });
      if (contract) setContract({ ...contract, signedAt: null, signedPdfUrl: null });
    } catch (err) {
      setError(err instanceof ClientError ? err.code : "SERVER");
    } finally {
      setPending(false);
    }
  }

  const shown = contract?.signedPdfUrl || contract?.sourceUrl;

  return (
    <div className="stack">
      <ContractHeader intro={t("contract.hospitalIntro")} month={month} pending={pending} onChange={changeMonth} />
      {validMonth ? <RecapReview month={month} hospital /> : null}
      {validMonth ? <HospitalMonthVerify month={month} /> : null}
      <ErrorLine code={error} />
      {!validMonth && <p role="status">{t("contract.chooseMonth")}</p>}
      {validMonth && contract === undefined && !error && <p role="status">{t("contract.loading")}</p>}
      {contract !== undefined && !contract?.sourceUrl && <p className="banner" role="status">{t("contract.empty")}</p>}
      {contract?.sourceUrl ? (
        <article key={month} className="stack">
          <p className="kicker">{contract.hospitalName}</p>
          <h2 style={{ fontSize: 22, fontWeight: 500 }}>{contract.title}</h2>
          {shown ? <iframe className="pdf-frame" title={contract.title} src={shown} /> : null}
          {contract.signedPdfUrl ? (
            <div className="stack">
              <p className="muted">{t("contract.signed", { name: contract.signerName, when: formatTime(contract.signedAt, lang) })}</p>
              <p>
                <a href={contract.signedPdfUrl} target="_blank" rel="noreferrer">
                  {t("contract.signedPdf")}
                </a>
              </p>
              <button type="button" className="btn" disabled={pending} onClick={() => void redraw()} style={{ alignSelf: "start" }}>
                {t("contract.redraw")}
              </button>
            </div>
          ) : (
            <div className="stack">
              <p className="field-hint">{t("contract.onPdf")}</p>
              <p className="field-label">{t("contract.signHere")}</p>
              <SignaturePad ref={pad} label={t("contract.signHere")} />
              <div className="row">
                <button type="button" className="btn" onClick={() => pad.current?.clear()}>
                  {t("contract.clear")}
                </button>
                <button type="button" className="btn btn-primary" disabled={pending} onClick={() => void save()}>
                  {pending ? t("action.saving") : t("contract.signSend")}
                </button>
              </div>
            </div>
          )}
        </article>
      ) : null}
    </div>
  );
}
