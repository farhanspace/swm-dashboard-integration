"use client";

import { useEffect, useState } from "react";
import { api, ClientError } from "@/lib/client";
import { formatTime } from "@/lib/dates";
import { useI18n } from "./Providers";
import { ErrorLine, Field } from "./ui";

type Hospital = { id: string; name: string; hospitalName: string };
type Contract = {
  hospitalId: string;
  hospitalName: string;
  signerName: string;
  title: string;
  signedAt: string | null;
  sourceUrl: string | null;
  signedPdfUrl: string | null;
};

export function CompanyContract() {
  const { lang, t } = useI18n();
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [hospitalId, setHospitalId] = useState("");
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [ready, setReady] = useState(false);

  function apply(nextHospitals: Hospital[], nextContracts: Contract[], id = hospitalId) {
    setHospitals(nextHospitals);
    setContracts(nextContracts);
    const chosen = id || nextHospitals[0]?.id || "";
    setHospitalId(chosen);
    const contract = nextContracts.find((row) => row.hospitalId === chosen);
    setTitle(contract?.title ?? "");
    setFile(null);
  }

  useEffect(() => {
    document.title = `${t("contract.title")} · SWM`;
    void api<{ hospitals: Hospital[]; contracts: Contract[] }>("/api/contract")
      .then((result) => apply(result.hospitals, result.contracts))
      .catch((err: unknown) => setError(err instanceof ClientError ? err.code : "SERVER"))
      .finally(() => setReady(true));
  }, [t]);

  const current = contracts.find((row) => row.hospitalId === hospitalId) ?? null;

  function choose(id: string) {
    setHospitalId(id);
    const contract = contracts.find((row) => row.hospitalId === id);
    setTitle(contract?.title ?? "");
    setFile(null);
    setError(null);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!hospitalId || !title.trim() || (!file && !current?.sourceUrl)) {
      setError(file ? "VALIDATION" : "PDF_REQUIRED");
      return;
    }
    setPending(true);
    setError(null);
    try {
      const form = new FormData();
      form.set("hospitalId", hospitalId);
      form.set("title", title.trim());
      if (file) form.set("file", file);
      await api("/api/contract/pdf", { method: "POST", body: form });
      const result = await api<{ hospitals: Hospital[]; contracts: Contract[] }>("/api/contract");
      apply(result.hospitals, result.contracts, hospitalId);
    } catch (err) {
      setError(err instanceof ClientError ? err.code : "SERVER");
    } finally {
      setPending(false);
    }
  }

  const shown = current?.signedPdfUrl || current?.sourceUrl;

  return (
    <div className="stack">
      <div>
        <h1 style={{ fontSize: 32, letterSpacing: "-0.02em", fontWeight: 500 }}>{t("contract.title")}</h1>
        <p className="muted">{t("contract.companyIntro")}</p>
      </div>
      <ErrorLine code={error} />
      {ready && hospitals.length === 0 ? <p className="banner">{t("contract.empty")}</p> : null}
      {hospitals.length > 0 ? (
        <form className="stack" onSubmit={(event) => void save(event)}>
          <Field label={t("contract.hospital")}>
            <select className="field" value={hospitalId} onChange={(event) => choose(event.target.value)}>
              {hospitals.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.hospitalName} · {row.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("contract.title")}>
            <input className="field" required value={title} onChange={(event) => setTitle(event.target.value)} />
          </Field>
          <Field label={t("contract.pdfFile")} hint={current?.signedPdfUrl ? t("contract.replaceClears") : undefined}>
            <input
              className="field"
              type="file"
              accept="application/pdf,.pdf"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
          </Field>
          <button className="btn btn-primary" type="submit" disabled={pending} style={{ alignSelf: "start" }}>
            {pending ? t("action.saving") : t("contract.sendPdf")}
          </button>
        </form>
      ) : null}
      {current?.signedAt ? (
        <p className="muted">{t("contract.signed", { name: current.signerName, when: formatTime(current.signedAt, lang) })}</p>
      ) : current?.sourceUrl ? (
        <p className="muted">{t("contract.unsigned")}</p>
      ) : null}
      {shown ? (
        <div className="stack">
          <p>
            <a href={shown} target="_blank" rel="noreferrer">
              {current?.signedPdfUrl ? t("contract.signedPdf") : t("contract.sourcePdf")}
            </a>
          </p>
          <iframe className="pdf-frame" title={current?.title || t("contract.title")} src={shown} />
        </div>
      ) : null}
    </div>
  );
}
