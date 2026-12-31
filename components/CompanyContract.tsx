"use client";

import { useEffect, useRef, useState } from "react";
import { api, ClientError } from "@/lib/client";
import { formatTime, isWorkDate, todayJakarta } from "@/lib/dates";
import { ContractHeader } from "./ContractHeader";
import { RecapReview } from "./RecapReview";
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
type CompanyContracts = { hospitals: Hospital[]; contracts: Contract[] };

export function CompanyContract() {
  const { lang, t } = useI18n();
  const [month, setMonth] = useState(() => todayJakarta().slice(0, 7));
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [hospitalId, setHospitalId] = useState("");
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [ready, setReady] = useState(false);
  const validMonth = isWorkDate(`${month}-01`);
  const path = `/api/contract?month=${encodeURIComponent(month)}`;

  function apply({ hospitals: nextHospitals, contracts: nextContracts }: CompanyContracts) {
    setHospitals(nextHospitals);
    setContracts(nextContracts);
    const chosen = nextHospitals.some((row) => row.id === hospitalId) ? hospitalId : nextHospitals[0]?.id || "";
    setHospitalId(chosen);
    const contract = nextContracts.find((row) => row.hospitalId === chosen);
    setTitle(contract?.title ?? "");
    setFile(null);
    setReady(true);
  }

  useEffect(() => {
    if (!validMonth) return;
    let active = true;
    void api<CompanyContracts>(path)
      .then((result) => { if (active) apply(result); })
      .catch((err: unknown) => { if (active) setError(err instanceof ClientError ? err.code : "SERVER"); });
    return () => { active = false; };
  }, [path, validMonth]);

  function changeMonth(value: string) {
    if (value === month) return;
    setReady(false);
    setContracts([]);
    setFile(null);
    setTitle("");
    setError(null);
    setMonth(value);
  }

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
      form.set("month", month);
      form.set("title", title.trim());
      if (file) form.set("file", file);
      await api("/api/contract/pdf", { method: "POST", body: form });
      apply(await api<CompanyContracts>(path));
      if (fileInput.current) fileInput.current.value = "";
    } catch (err) {
      setError(err instanceof ClientError ? err.code : "SERVER");
    } finally {
      setPending(false);
    }
  }

  const shown = current?.signedPdfUrl || current?.sourceUrl;

  return (
    <div className="stack">
      <ContractHeader intro={t("contract.companyIntro")} month={month} pending={pending} onChange={changeMonth} />
      {validMonth ? <RecapReview month={month} hospital={false} /> : null}
      <ErrorLine code={error} />
      {!validMonth && <p role="status">{t("contract.chooseMonth")}</p>}
      {validMonth && !ready && !error && <p role="status">{t("contract.loading")}</p>}
      {ready && hospitals.length === 0 ? <p className="banner">{t("contract.noHospitals")}</p> : null}
      {ready && hospitals.length > 0 ? (
        <form className="stack" onSubmit={(event) => void save(event)}>
          <Field label={t("contract.hospital")}>
            <select className="field" disabled={pending} value={hospitalId} onChange={(event) => choose(event.target.value)}>
              {hospitals.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.hospitalName} · {row.name}
                </option>
              ))}
            </select>
          </Field>
          {!current?.sourceUrl && <p className="muted" role="status">{t("contract.empty")}</p>}
          <Field label={t("contract.documentTitle")}>
            <input className="field" disabled={pending} required value={title} onChange={(event) => setTitle(event.target.value)} />
          </Field>
          <Field label={t("contract.pdfFile")} hint={current?.signedPdfUrl ? t("contract.replaceClears") : undefined}>
            <input
              key={hospitalId}
              ref={fileInput}
              className="field"
              type="file"
              disabled={pending}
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
