"use client";

import { useEffect, useState } from "react";
import { api, ClientError } from "@/lib/client";
import { formatClock, formatDate, formatTime } from "@/lib/dates";
import { CHECK_LABEL, GAS_LABEL, STATUS_LABEL, STEP_LABEL } from "@/lib/labels";
import { CHECK_KEYS, GAS_TYPES, MACHINE_STATUS, type CheckKey, type GasType, type MachineStatus } from "@/lib/types";
import { stepDone, stepsForShift, type StepId } from "@/lib/workflow";
import { PhotoField, Proof, type PhotoValue } from "./PhotoField";
import { useI18n } from "./Providers";
import { useSession } from "./Shell";
import { ErrorLine, Field, StatusMark } from "./ui";
import { useDay } from "./useDay";

const emptyChecks = (): Record<CheckKey, boolean> => ({
  pressure_gauge: false,
  leak_test: false,
  hoses: false,
  valves: false,
  emergency_stop: false,
  area_clear: false,
});

export function OperatorDesk() {
  const user = useSession();
  const { lang, t } = useI18n();
  const { data, error, loading, reload, setDate } = useDay();
  const [picked, setPicked] = useState<StepId | null>(null);
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [armOut, setArmOut] = useState(false);
  const [checks, setChecks] = useState(emptyChecks);
  const [machineStatus, setMachineStatus] = useState<MachineStatus>("pass");
  const [machineNotes, setMachineNotes] = useState("");
  const [machinePhoto, setMachinePhoto] = useState<PhotoValue>(null);
  const [gas, setGas] = useState<GasType>("oxygen");
  const [serials, setSerials] = useState(["", "", ""]);
  const [pressure, setPressure] = useState("150");
  const [batchNotes, setBatchNotes] = useState("");
  const [batchPhoto, setBatchPhoto] = useState<PhotoValue>(null);
  const [summaryNotes, setSummaryNotes] = useState("");
  const [summaryPhoto, setSummaryPhoto] = useState<PhotoValue>(null);

  useEffect(() => {
    document.title = `${t("nav.workspace")} · SWM`;
  }, [t]);

  useEffect(() => {
    setPicked(null);
    setArmOut(false);
  }, [data?.date]);

  const shift = user.shiftAssignment === 2 ? 2 : 1;
  const attendance = data?.attendance[0] ?? null;
  const preStart = data?.machineChecks.find((row) => row.phase === "pre_start") ?? null;
  const shutdown = data?.machineChecks.find((row) => row.phase === "shutdown") ?? null;
  const summary = data?.summaries[0] ?? null;
  const batches = data?.batches ?? [];
  const order = stepsForShift(shift);
  const gate = { attendance, preStart, shutdown, batches, summary };
  const current = order.find((id) => !stepDone(id, gate)) ?? "clockOut";
  const step = picked ?? current;
  const stepIndex = order.indexOf(step);
  const nextBatch = (batches.reduce((max, row) => Math.max(max, row.batchNumber), 0) || 0) + 1;

  if (!data && loading) {
    return (
      <div className="skeleton" role="status">
        <span className="sr-only">{t("common.loading")}</span>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="stack">
        <ErrorLine code={error} />
        <button type="button" className="btn" onClick={() => void reload()}>
          {t("action.retry")}
        </button>
      </div>
    );
  }

  if (data.needsShift || (user.shiftAssignment !== 1 && user.shiftAssignment !== 2)) {
    return <p className="banner">{t("operator.noShift")}</p>;
  }

  const clockedIn = Boolean(attendance);
  const clockedOut = Boolean(attendance?.clockOutAt);
  const canLog = data.permissions.log && clockedIn && !clockedOut;

  function readyForFill() {
    if (!canLog) return false;
    if (shift === 1 && !preStart) return false;
    return true;
  }

  async function run(task: () => Promise<void>) {
    setPending(true);
    setFormError(null);
    try {
      await task();
      await reload();
    } catch (err) {
      setFormError(err instanceof ClientError ? err.code : "SERVER");
    } finally {
      setPending(false);
    }
  }

  function clock(action: "in" | "out") {
    return run(async () => {
      await api("/api/attendance", {
        method: "POST",
        body: JSON.stringify({ action, workDate: data!.date }),
      });
      setArmOut(false);
      setPicked(null);
    });
  }

  function saveMachine(phase: "pre_start" | "shutdown") {
    if (!machinePhoto) {
      setFormError("PHOTO_REQUIRED");
      return;
    }
    if (machineStatus === "pass" && CHECK_KEYS.some((key) => !checks[key])) {
      setFormError("CHECKS_REQUIRED");
      return;
    }
    if (machineStatus !== "pass" && machineNotes.trim().length < 8) {
      setFormError("NOTES_REQUIRED");
      return;
    }
    return run(async () => {
      await api("/api/machine-checks", {
        method: "POST",
        body: JSON.stringify({
          workDate: data!.date,
          phase,
          status: machineStatus,
          checklist: checks,
          notes: machineNotes,
          photoUrl: machinePhoto.url,
          photoName: machinePhoto.name,
        }),
      });
      setChecks(emptyChecks());
      setMachineNotes("");
      setMachinePhoto(null);
      setPicked(null);
    });
  }

  function validateBatch(batchId: string) {
    return run(async () => {
      await api("/api/operator-validation", { method: "POST", body: JSON.stringify({ batchId }) });
    });
  }

  function saveBatch() {
    const clean = serials.map((serial) => serial.trim());
    if (new Set(clean.map((serial) => serial.toLowerCase())).size !== 3 || clean.some((serial) => !serial)) {
      setFormError("SERIALS_REQUIRED");
      return;
    }
    const bar = Number(pressure);
    if (!Number.isFinite(bar) || bar < 1 || bar > 350) {
      setFormError("VALIDATION");
      return;
    }
    if (!batchPhoto) {
      setFormError("PHOTO_REQUIRED");
      return;
    }
    return run(async () => {
      await api("/api/batches", {
        method: "POST",
        body: JSON.stringify({
          workDate: data!.date,
          batchNumber: nextBatch,
          gasType: gas,
          serials: clean,
          pressureBar: bar,
          notes: batchNotes,
          photoUrl: batchPhoto.url,
          photoName: batchPhoto.name,
        }),
      });
      setSerials(["", "", ""]);
      setBatchNotes("");
      setBatchPhoto(null);
      setPicked("batches");
    });
  }

  function saveSummary() {
    if (!summaryPhoto) {
      setFormError("PHOTO_REQUIRED");
      return;
    }
    if (batches.length === 0 && summaryNotes.trim().length < 8) {
      setFormError("NO_BATCHES");
      return;
    }
    return run(async () => {
      await api("/api/summaries", {
        method: "POST",
        body: JSON.stringify({
          workDate: data!.date,
          notes: summaryNotes,
          photoUrl: summaryPhoto.url,
          photoName: summaryPhoto.name,
        }),
      });
      setSummaryNotes("");
      setSummaryPhoto(null);
      setPicked(null);
    });
  }

  const openEarlier = order.filter((id) => id !== "clockOut" && !stepDone(id, gate)).map((id) => t(STEP_LABEL[id]));

  const blocked =
    step !== "clockIn" &&
    step !== "clockOut" &&
    order.slice(0, stepIndex).some((id) => id !== "batches" && !stepDone(id, gate));

  return (
    <div className="stack" style={{ opacity: loading ? 0.72 : 1 }}>
      <div className="spread">
        <div>
          <p className="kicker">
            <span className="mono">{formatDate(data.date, lang)}</span>
            {" · "}
            {shift === 1 ? t("shift.1") : t("shift.2")}
            {user.station ? ` · ${user.station}` : ""}
          </p>
          <h1 style={{ fontSize: 32, letterSpacing: "-0.02em", fontWeight: 500, marginTop: 6 }}>
            {t(STEP_LABEL[step])}
          </h1>
          <p className="muted" style={{ marginTop: 4 }}>
            {t("operator.stepOf", { n: stepIndex + 1, total: order.length })}
            {" · "}
            {user.name}
          </p>
        </div>
        <div className="stack" style={{ alignItems: "flex-end" }}>
          <label className="field-block" style={{ width: 180 }}>
            <span className="field-label">{t("common.date")}</span>
            <input
              className="field"
              type="date"
              max={data.today}
              value={data.date}
              onChange={(event) => event.target.value && setDate(event.target.value)}
            />
          </label>
          <StatusMark tone={clockedOut ? "neutral" : clockedIn ? "ok" : "warn"}>
            {clockedOut ? t("status.clockedOut") : clockedIn ? t("status.clockedIn") : t("status.notClocked")}
            {attendance ? ` · ${formatClock(clockedOut ? attendance.clockOutAt : attendance.clockInAt, lang)}` : ""}
          </StatusMark>
        </div>
      </div>

      {data.date !== data.today ? <p className="banner">{t("date.closed")}</p> : null}
      {shift === 2 ? (
        <p className="banner">
          {data.preStartContext
            ? t("operator.contextPreStart", {
                status: t(STATUS_LABEL[data.preStartContext.status]),
                time: formatClock(data.preStartContext.createdAt, lang),
              })
            : t("operator.contextMissing")}
        </p>
      ) : null}

      <div className="desk-grid">
        <ol className="rail" aria-label={t("nav.workspace")}>
          {order.map((id, index) => {
            const state = stepDone(id, gate) ? "done" : id === current ? "open" : "waiting";
            return (
              <li key={id}>
                <button
                  type="button"
                  className={step === id ? "rail-item is-current" : "rail-item"}
                  aria-current={step === id ? "step" : undefined}
                  onClick={() => {
                    setPicked(id);
                    setFormError(null);
                    setArmOut(false);
                  }}
                >
                  <span className="rail-index">{String(index + 1).padStart(2, "0")}</span>
                  <span>
                    <span className="rail-label">{t(STEP_LABEL[id])}</span>
                    <span className="rail-state">
                      {state === "done" ? t("status.done") : state === "open" ? t("status.open") : t("status.waiting")}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>

        <section className="panel stack">
          <ErrorLine code={formError || error} />
          {step === "clockIn" ? (
            clockedIn ? (
              <Recorded
                title={t("operator.recorded")}
                when={formatTime(attendance?.clockInAt, lang)}
                who={user.name}
              />
            ) : (
              <div className="stack">
                <p>{t("operator.clockInHelp")}</p>
                <button type="button" className="btn btn-primary btn-large" disabled={!data.permissions.log || pending} onClick={() => void clock("in")}>
                  {pending ? t("action.saving") : t("action.clockIn")}
                </button>
              </div>
            )
          ) : null}

          {step === "preStart" || step === "shutdown" ? (
            (step === "preStart" ? preStart : shutdown) ? (
              <MachineRecord row={step === "preStart" ? preStart! : shutdown!} />
            ) : blocked || !canLog ? (
              <p>{clockedOut ? t("operator.closedShift") : t("operator.locked")}</p>
            ) : (
              <div className="stack">
                <Field label={t("operator.machineStatus")}>
                  <select className="field" value={machineStatus} onChange={(event) => setMachineStatus(event.target.value as MachineStatus)}>
                    {MACHINE_STATUS.map((status) => (
                      <option key={status} value={status}>
                        {t(STATUS_LABEL[status])}
                      </option>
                    ))}
                  </select>
                </Field>
                <fieldset>
                  <legend>{t("operator.checklist")}</legend>
                  {CHECK_KEYS.map((key) => (
                    <label key={key} className="check">
                      <input
                        type="checkbox"
                        checked={checks[key]}
                        onChange={(event) => setChecks((prev) => ({ ...prev, [key]: event.target.checked }))}
                      />
                      <span>{t(CHECK_LABEL[key])}</span>
                    </label>
                  ))}
                </fieldset>
                <Field label={t("operator.notes")} hint={t("operator.notesHint")}>
                  <textarea className="field" value={machineNotes} onChange={(event) => setMachineNotes(event.target.value)} />
                </Field>
                <PhotoField value={machinePhoto} onChange={setMachinePhoto} />
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={pending}
                  onClick={() => void saveMachine(step === "preStart" ? "pre_start" : "shutdown")}
                >
                  {pending ? t("action.saving") : t("action.save")}
                </button>
              </div>
            )
          ) : null}

          {step === "batches" ? (
            <div className="stack">
              {blocked || !readyForFill() || summary ? (
                <p>{summary ? t("error.SUMMARY_LOCKED") : clockedOut ? t("operator.closedShift") : t("operator.locked")}</p>
              ) : (
                <div className="stack">
                  <p className="muted">{t("operator.addMore")}</p>
                  <div className="form-grid">
                    <Field label={t("operator.batchNumber")}>
                      <input className="field mono" value={String(nextBatch).padStart(2, "0")} readOnly />
                    </Field>
                    <Field label={t("operator.gas")}>
                      <select className="field" value={gas} onChange={(event) => setGas(event.target.value as GasType)}>
                        {GAS_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {t(GAS_LABEL[type])}
                          </option>
                        ))}
                      </select>
                    </Field>
                    {serials.map((serial, index) => (
                      <Field key={index} label={t("operator.serial", { n: index + 1 })}>
                        <input
                          className="field mono"
                          value={serial}
                          onChange={(event) =>
                            setSerials((prev) => prev.map((item, itemIndex) => (itemIndex === index ? event.target.value : item)))
                          }
                        />
                      </Field>
                    ))}
                    <Field label={t("operator.pressure")}>
                      <input className="field mono" inputMode="decimal" value={pressure} onChange={(event) => setPressure(event.target.value)} />
                    </Field>
                    <div className="wide">
                      <Field label={t("operator.notes")} hint={t("common.optional")}>
                        <textarea className="field" value={batchNotes} onChange={(event) => setBatchNotes(event.target.value)} />
                      </Field>
                    </div>
                  </div>
                  <PhotoField value={batchPhoto} onChange={setBatchPhoto} />
                  <button type="button" className="btn btn-primary" disabled={pending} onClick={() => void saveBatch()}>
                    {pending ? t("action.saving") : t("action.addBatch")}
                  </button>
                </div>
              )}
              {batches.length === 0 ? <p className="muted">{t("empty.batches")}</p> : null}
              {batches.map((row) => (
                <article key={row.id} className="stack" style={{ borderTop: "1px solid var(--line)", paddingTop: 12 }}>
                  <div className="spread">
                    <strong className="mono">
                      {String(row.batchNumber).padStart(2, "0")} · {t(GAS_LABEL[row.gasType])}
                    </strong>
                    <StatusMark tone={row.verified ? "ok" : "warn"}>
                      {row.verified ? t("status.verifiedRs") : t("status.pendingRs")}
                    </StatusMark>
                  </div>
                  <p className="mono">
                    {row.serials.join(" · ")} · {row.pressureBar} bar
                  </p>
                  <p className="muted">
                    {formatTime(row.createdAt, lang)} · {row.operatorName}
                  </p>
                  {row.notes ? <p>{row.notes}</p> : null}
                  <Proof url={row.photoUrl} />
                  <div className="row">
                    <StatusMark tone={row.operatorValidated ? "ok" : "warn"}>
                      {row.operatorValidated ? t("status.operatorOk") : t("status.operatorPending")}
                    </StatusMark>
                    {row.operatorId === user.id && data.date === data.today && !row.operatorValidated ? (
                      <button type="button" className="btn" disabled={pending} onClick={() => void validateBatch(row.id)}>
                        {t("operator.validate")}
                      </button>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          ) : null}

          {step === "summary" ? (
            summary ? (
              <div className="stack">
                <Recorded title={t("operator.recorded")} when={formatTime(summary.createdAt, lang)} who={summary.operatorName} />
                <p>{t("operator.summaryTotals", { batches: summary.totalBatches, cylinders: summary.totalCylinders })}</p>
                <StatusMark tone={summary.verified ? "ok" : "warn"}>
                  {summary.verified ? t("status.verifiedRs") : t("status.pendingRs")}
                </StatusMark>
                {summary.notes ? <p>{summary.notes}</p> : null}
                <Proof url={summary.photoUrl} />
              </div>
            ) : blocked || !readyForFill() ? (
              <p>{clockedOut ? t("operator.closedShift") : t("operator.locked")}</p>
            ) : (
              <div className="stack">
                <p>{t("operator.summaryTotals", { batches: batches.length, cylinders: batches.length * 3 })}</p>
                <p className="muted">{batches.length ? t("operator.summaryHint") : t("operator.emptySummaryHint")}</p>
                <Field label={t("operator.notes")} hint={batches.length ? t("common.optional") : t("operator.notesHint")}>
                  <textarea className="field" value={summaryNotes} onChange={(event) => setSummaryNotes(event.target.value)} />
                </Field>
                <PhotoField value={summaryPhoto} onChange={setSummaryPhoto} />
                <button type="button" className="btn btn-primary" disabled={pending} onClick={() => void saveSummary()}>
                  {pending ? t("action.saving") : t("action.save")}
                </button>
              </div>
            )
          ) : null}

          {step === "clockOut" ? (
            clockedOut ? (
              <Recorded title={t("status.clockedOut")} when={formatTime(attendance?.clockOutAt, lang)} who={user.name} />
            ) : !clockedIn || !data.permissions.log ? (
              <p>{t("operator.locked")}</p>
            ) : (
              <div className="stack">
                <p>{t("operator.clockOutHelp")}</p>
                {openEarlier.length ? <p>{t("operator.clockOutOpen", { steps: openEarlier.join(", ") })}</p> : null}
                <button
                  type="button"
                  className="btn btn-primary btn-large"
                  disabled={pending}
                  onClick={() => {
                    if (!armOut) {
                      setArmOut(true);
                      return;
                    }
                    void clock("out");
                  }}
                >
                  {pending ? t("action.saving") : armOut ? t("action.confirmClockOut") : t("action.clockOut")}
                </button>
              </div>
            )
          ) : null}
        </section>
      </div>
    </div>
  );
}

function Recorded({ title, when, who }: { title: string; when: string; who: string }) {
  return (
    <div>
      <p className="kicker">{title}</p>
      <p className="mono" style={{ marginTop: 4 }}>
        {when} · {who}
      </p>
    </div>
  );
}

function MachineRecord({
  row,
}: {
  row: {
    status: MachineStatus;
    notes: string | null;
    photoUrl: string | null;
    operatorName: string;
    createdAt: string;
    checklist: Record<CheckKey, boolean>;
  };
}) {
  const { lang, t } = useI18n();
  return (
    <div className="stack">
      <Recorded title={t("operator.recorded")} when={formatTime(row.createdAt, lang)} who={row.operatorName} />
      <StatusMark tone={row.status === "pass" ? "ok" : row.status === "attention" ? "warn" : "danger"}>
        {t(STATUS_LABEL[row.status])}
      </StatusMark>
      <ul className="log">
        {CHECK_KEYS.map((key) => (
          <li key={key}>
            {row.checklist[key] ? t("status.done") : t("status.waiting")} · {t(CHECK_LABEL[key])}
          </li>
        ))}
      </ul>
      {row.notes ? <p>{row.notes}</p> : null}
      <Proof url={row.photoUrl} />
    </div>
  );
}
