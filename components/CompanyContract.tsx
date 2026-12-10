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
  body: string;
  signedAt: string | null;
  signatureUrl: string | null;
};

export function CompanyContract() {
  const { lang, t } = useI18n();
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [hospitalId, setHospitalId] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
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
    setBody(contract?.body ?? "");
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
    setBody(contract?.body ?? "");
    setError(null);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!hospitalId || !title.trim() || !body.trim()) {
      setError("FIELDS_REQUIRED");
      return;
    }
    setPending(true);
    setError(null);
    try {
      await api("/api/contract", {
        method: "PUT",
        body: JSON.stringify({ hospitalId, title: title.trim(), body: body.trim() }),
      });
      const result = await api<{ hospitals: Hospital[]; contracts: Contract[] }>("/api/contract");
      apply(result.hospitals, result.contracts, hospitalId);
    } catch (err) {
      setError(err instanceof ClientError ? err.code : "SERVER");
    } finally {
      setPending(false);
    }
  }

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
          <Field label={t("contract.document")} hint={current?.signatureUrl ? t("contract.clears") : undefined}>
            <textarea className="field" required rows={12} value={body} onChange={(event) => setBody(event.target.value)} />
          </Field>
          <button className="btn btn-primary" type="submit" disabled={pending} style={{ alignSelf: "start" }}>
            {pending ? t("action.saving") : t("action.save")}
          </button>
        </form>
      ) : null}
      {current?.signatureUrl ? (
        <article className="contract">
          <p className="muted">{t("contract.signed", { name: current.signerName, when: formatTime(current.signedAt, lang) })}</p>
          <img className="sign-pad" src={current.signatureUrl} alt={t("contract.signHere")} style={{ marginTop: 12 }} />
        </article>
      ) : current ? (
        <p className="muted">{t("contract.unsigned")}</p>
      ) : null}
    </div>
  );
}
