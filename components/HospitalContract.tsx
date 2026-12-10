"use client";

import { useEffect, useRef, useState } from "react";
import { api, ClientError } from "@/lib/client";
import { formatTime } from "@/lib/dates";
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
  const pad = useRef<SignaturePadHandle>(null);
  const [contract, setContract] = useState<Contract | null>(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [drawing, setDrawing] = useState(false);

  async function load() {
    const result = await api<{ contract: Contract | null }>("/api/contract");
    setContract(result.contract);
    setMissing(!result.contract?.sourceUrl);
    setDrawing(!result.contract?.signedPdfUrl);
  }

  useEffect(() => {
    document.title = `${t("contract.title")} · SWM`;
    void load().catch((err: unknown) => setError(err instanceof ClientError ? err.code : "SERVER"));
  }, [t]);

  async function save() {
    const png = pad.current?.exportPng();
    if (!png) {
      setError("SIGNATURE_EMPTY");
      return;
    }
    setPending(true);
    setError(null);
    try {
      await api("/api/contract/sign", { method: "POST", body: JSON.stringify({ png }) });
      await load();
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
      await api("/api/contract/sign", { method: "DELETE" });
      setDrawing(true);
      await load();
    } catch (err) {
      setError(err instanceof ClientError ? err.code : "SERVER");
    } finally {
      setPending(false);
    }
  }

  const shown = !drawing && contract?.signedPdfUrl ? contract.signedPdfUrl : contract?.sourceUrl;

  return (
    <div className="stack">
      <div>
        <h1 style={{ fontSize: 32, letterSpacing: "-0.02em", fontWeight: 500 }}>{t("contract.title")}</h1>
        <p className="muted">{t("contract.hospitalIntro")}</p>
      </div>
      <ErrorLine code={error} />
      {missing ? <p className="banner">{t("contract.empty")}</p> : null}
      {contract?.sourceUrl ? (
        <article className="stack">
          <p className="kicker">{contract.hospitalName}</p>
          <h2 style={{ fontSize: 22, fontWeight: 500 }}>{contract.title}</h2>
          {shown ? <iframe className="pdf-frame" title={contract.title} src={shown} /> : null}
          {contract.signedPdfUrl && !drawing ? (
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
