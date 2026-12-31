"use client";

import { useEffect, useState } from "react";
import { api, ClientError } from "@/lib/client";
import { todayJakarta } from "@/lib/dates";
import { shiftKey } from "@/lib/shifts";
import { DateField } from "./DateField";
import { MachineDutyNotice, type MachineDuty } from "./MachineDutyNotice";
import { PhotoField, Proof, type PhotoValue } from "./PhotoField";
import { useI18n } from "./Providers";
import { ErrorLine, Field } from "./ui";

type Report = {
  id: string;
  workDate: string;
  shift: number;
  phase: "start" | "end";
  compressorHours: number;
  fillerHours: number;
  compressorPhotoUrl: string;
  generatorPhotoUrl: string;
  fillerPhotoUrl: string;
  meterPhotoUrl: string;
  notes: string;
  operatorName: string;
};

export function MachineRunDesk({ canFile, embedded = false }: { canFile: boolean; embedded?: boolean }) {
  const { t } = useI18n();
  const [reports, setReports] = useState<Report[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [compressorHours, setCompressorHours] = useState("");
  const [fillerHours, setFillerHours] = useState("");
  const [compressorPhoto, setCompressorPhoto] = useState<PhotoValue>(null);
  const [generatorPhoto, setGeneratorPhoto] = useState<PhotoValue>(null);
  const [fillerPhoto, setFillerPhoto] = useState<PhotoValue>(null);
  const [meterPhoto, setMeterPhoto] = useState<PhotoValue>(null);
  const [notes, setNotes] = useState("");
  const [phase, setPhase] = useState<"start" | "end">("start");
  const [duty, setDuty] = useState<MachineDuty | null>(null);
  const today = todayJakarta();
  const [date, setDate] = useState(today);

  async function load(nextDate = date) {
    const result = await api<{ reports: Report[]; duty: MachineDuty | null }>(`/api/machine-reports?date=${nextDate}`);
    setReports(result.reports);
    setDuty(result.duty);
    if (result.duty?.startDone && !result.duty.endDone) setPhase("end");
    else if (!result.duty?.startDone) setPhase("start");
  }

  useEffect(() => {
    if (!embedded) document.title = `${t("machineRun.title")} · SWM`;
    void load(date).catch((err: unknown) => setError(err instanceof ClientError ? err.code : "SERVER"));
  }, [date, embedded, t]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const compressor = Number(compressorHours);
    const filler = Number(fillerHours);
    if (
      compressorHours.trim() === "" ||
      fillerHours.trim() === "" ||
      !Number.isFinite(compressor) ||
      !Number.isFinite(filler) ||
      compressor < 0 ||
      filler < 0 ||
      !notes.trim() ||
      !compressorPhoto ||
      !generatorPhoto ||
      !fillerPhoto ||
      !meterPhoto
    ) {
      setError("FIELDS_REQUIRED");
      return;
    }
    setPending(true);
    setError(null);
    try {
      await api("/api/machine-reports", {
        method: "POST",
        body: JSON.stringify({
          compressorHours: compressor,
          fillerHours: filler,
          compressorPhotoUrl: compressorPhoto.url,
          generatorPhotoUrl: generatorPhoto.url,
          fillerPhotoUrl: fillerPhoto.url,
          meterPhotoUrl: meterPhoto.url,
          notes: notes.trim(),
          phase,
          workDate: date,
        }),
      });
      setCompressorHours("");
      setFillerHours("");
      setCompressorPhoto(null);
      setGeneratorPhoto(null);
      setFillerPhoto(null);
      setMeterPhoto(null);
      setNotes("");
      await load();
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
        {embedded ? (
          <h2 style={{ fontSize: 22, fontWeight: 500 }}>{t("machineRun.title")}</h2>
        ) : (
          <h1 style={{ fontSize: 32, letterSpacing: "-0.02em", fontWeight: 500 }}>{t("machineRun.title")}</h1>
        )}
        <p className="muted">{t("machineRun.intro")}</p>
      </div>
      <ErrorLine code={error} />
      {canFile ? <MachineDutyNotice duty={duty} finishing /> : null}
      {canFile ? (
        <form className="stack" onSubmit={(event) => void save(event)}>
          <Field label={t("fill.date")}>
            <DateField required max={today} value={date} onChange={(value) => value && setDate(value)} />
          </Field>
          <Field label={t("machineRun.phase")}>
            <select className="field" value={phase} onChange={(event) => setPhase(event.target.value === "end" ? "end" : "start")}>
              <option value="start">{t("machineRun.start")}</option>
              <option value="end">{t("machineRun.end")}</option>
            </select>
          </Field>
          <div className="form-grid">
            <Field label={t("machineRun.compressorHours")}>
              <input className="field mono" inputMode="decimal" required value={compressorHours} onChange={(event) => setCompressorHours(event.target.value)} />
            </Field>
            <Field label={t("machineRun.fillerHours")}>
              <input className="field mono" inputMode="decimal" required value={fillerHours} onChange={(event) => setFillerHours(event.target.value)} />
            </Field>
          </div>
          <div className="form-grid">
            <PhotoField label={t("machineRun.compressorPhoto")} value={compressorPhoto} onChange={setCompressorPhoto} />
            <PhotoField label={t("machineRun.generatorPhoto")} value={generatorPhoto} onChange={setGeneratorPhoto} />
            <PhotoField label={t("machineRun.fillerPhoto")} value={fillerPhoto} onChange={setFillerPhoto} />
            <PhotoField label={t("machineRun.meterPhoto")} value={meterPhoto} onChange={setMeterPhoto} />
          </div>
          <Field label={t("fill.notes")}>
            <textarea className="field" required value={notes} onChange={(event) => setNotes(event.target.value)} />
          </Field>
          <button className="btn btn-primary" type="submit" disabled={pending} style={{ alignSelf: "start" }}>
            {pending ? t("action.saving") : t("action.save")}
          </button>
        </form>
      ) : null}
      <div className="stack">
        {reports.length === 0 ? <p className="muted">{t("empty.table")}</p> : null}
        {reports.map((row) => (
          <article key={row.id} className="stack" style={{ borderTop: "1px solid var(--line)", paddingTop: 12 }}>
            <div className="spread">
              <strong className="mono">{row.workDate}</strong>
              <span className="muted">
                {t(shiftKey(row.shift))} · {row.phase === "end" ? t("machineRun.end") : t("machineRun.start")} · {row.operatorName}
              </span>
            </div>
            <p>
              {t("machineRun.compressorHours")}: <span className="mono">{row.compressorHours}</span>
              {" · "}
              {t("machineRun.fillerHours")}: <span className="mono">{row.fillerHours}</span>
            </p>
            <p>{row.notes}</p>
            <div className="form-grid">
              <div>
                <p className="field-label">{t("machineRun.compressorPhoto")}</p>
                <Proof url={row.compressorPhotoUrl} />
              </div>
              <div>
                <p className="field-label">{t("machineRun.generatorPhoto")}</p>
                <Proof url={row.generatorPhotoUrl} />
              </div>
              <div>
                <p className="field-label">{t("machineRun.fillerPhoto")}</p>
                <Proof url={row.fillerPhotoUrl} />
              </div>
              <div>
                <p className="field-label">{t("machineRun.meterPhoto")}</p>
                <Proof url={row.meterPhotoUrl} />
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
