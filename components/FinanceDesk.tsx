"use client";

import { useEffect, useState } from "react";
import { api, ClientError } from "@/lib/client";
import { todayJakarta } from "@/lib/dates";
import { type CashMovement } from "@/lib/finance";
import { CloseBooks } from "./CloseBooks";
import { useI18n } from "./Providers";
import { ErrorLine, Field } from "./ui";
import type { MessageKey } from "@/lib/i18n";

type Tab = "mutasi" | "income" | "balance";

type Report = {
  from: string;
  to: string;
  closedThrough: string | null;
  income: { revenue: number; cogs: number; expense: number; profit: number };
  balance: {
    cash: number;
    receivable: number;
    inventory: number;
    assets: number;
    payable: number;
    liabilities: number;
    capital: number;
    earnings: number;
    equity: number;
    balanced: boolean;
  };
  cashflow: {
    opening: number;
    inflow: number;
    outflow: number;
    closing: number;
    movements: CashMovement[];
  };
};

function money(value: number) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);
}

function formatAmountDots(value: string) {
  const digits = value.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 15);
  if (!digits) return "";
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function dayAfter(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
}

function bankDate(value: string) {
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

function withBalance(opening: number, movements: CashMovement[]) {
  let balance = opening;
  return movements.map((row) => {
    balance += row.direction === "in" ? row.amount : -row.amount;
    return { ...row, balance };
  });
}

export function FinanceDesk() {
  const { t } = useI18n();
  const today = todayJakarta();
  const [tab, setTab] = useState<Tab>("mutasi");
  const [mode, setMode] = useState<"month" | "range">("month");
  const [month, setMonth] = useState(today.slice(0, 7));
  const [from, setFrom] = useState(`${today.slice(0, 7)}-01`);
  const [to, setTo] = useState(today);
  const [asOf, setAsOf] = useState(today);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [pending, setPending] = useState(false);
  const [memo, setMemo] = useState("");
  const [amount, setAmount] = useState("");
  const [entryDate, setEntryDate] = useState(today);
  const [direction, setDirection] = useState<"in" | "out">("in");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [armedId, setArmedId] = useState<string | null>(null);

  useEffect(() => {
    document.title = `${t("nav.finance")} · SWM`;
  }, [t]);

  useEffect(() => {
    if (tab !== "balance" && mode === "range" && from > to) {
      setError("VALIDATION");
      setReport(null);
      return;
    }
    const query = tab === "balance" ? `asOf=${asOf}` : mode === "month" ? `month=${month}` : `from=${from}&to=${to}`;
    let cancel = false;
    setError(null);
    api<Report>(`/api/finance?${query}`)
      .then((result) => {
        if (cancel) return;
        setReport(result);
        setEntryDate((current) => (result.closedThrough && current <= result.closedThrough ? dayAfter(result.closedThrough) : current));
      })
      .catch((err: unknown) => {
        if (!cancel) setError(err instanceof ClientError ? err.code : "SERVER");
      });
    return () => {
      cancel = true;
    };
  }, [tab, mode, month, from, to, asOf, reloadKey]);

  function resetForm() {
    setEditingId(null);
    setArmedId(null);
    setMemo("");
    setAmount("");
    setDirection("in");
    setEntryDate(today);
  }

  function startEdit(row: CashMovement) {
    setEditingId(row.pairId);
    setArmedId(null);
    setEntryDate(row.workDate);
    setMemo(row.memo);
    setAmount(formatAmountDots(String(row.amount)));
    setDirection(row.direction);
    setError(null);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const parsed = Number(amount.replace(/\D/g, ""));
    const debitAccount = direction === "in" ? "cash" : "expense";
    const creditAccount = direction === "in" ? "revenue" : "cash";
    if (memo.trim().length < 2 || !Number.isInteger(parsed) || parsed <= 0 || debitAccount === creditAccount) {
      setError("VALIDATION");
      return;
    }
    setPending(true);
    setError(null);
    try {
      await api("/api/finance", {
        method: editingId ? "PATCH" : "POST",
        body: JSON.stringify({
          pairId: editingId ?? undefined,
          workDate: entryDate,
          memo: memo.trim(),
          amount: parsed,
          debit: debitAccount,
          credit: creditAccount,
        }),
      });
      resetForm();
      setReloadKey((value) => value + 1);
    } catch (err) {
      setError(err instanceof ClientError ? err.code : "SERVER");
    } finally {
      setPending(false);
    }
  }

  async function remove(pairId: string) {
    if (armedId !== pairId) {
      setArmedId(pairId);
      return;
    }
    setPending(true);
    setError(null);
    try {
      await api(`/api/finance?pairId=${encodeURIComponent(pairId)}`, { method: "DELETE" });
      if (editingId === pairId) resetForm();
      else setArmedId(null);
      setReloadKey((value) => value + 1);
    } catch (err) {
      setError(err instanceof ClientError ? err.code : "SERVER");
    } finally {
      setPending(false);
    }
  }

  function locked(workDate: string) {
    return Boolean(report?.closedThrough && workDate <= report.closedThrough);
  }

  const tabs: { id: Tab; label: MessageKey }[] = [
    { id: "mutasi", label: "finance.mutasiTab" },
    { id: "income", label: "finance.income" },
    { id: "balance", label: "finance.balance" },
  ];

  return (
    <div className="stack">
      <div>
        <h1 style={{ fontSize: 32, letterSpacing: "-0.02em", fontWeight: 500 }}>{t("nav.finance")}</h1>
        <p className="muted">{t("finance.hubIntro")}</p>
      </div>
      <div className="finance-tabs" role="tablist" aria-label={t("nav.finance")}>
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            className={tab === item.id ? "finance-tab is-active" : "finance-tab"}
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
          >
            {t(item.label)}
          </button>
        ))}
      </div>
      {tab !== "mutasi" && tab === "balance" ? (
        <Field label={t("finance.position")}>
          <input className="field" type="date" value={asOf} onChange={(event) => event.target.value && setAsOf(event.target.value)} />
        </Field>
      ) : null}
      {tab !== "mutasi" && tab !== "balance" ? (
        <>
          <div className="period-switch" role="group" aria-label={t("finance.income")}>
            <button type="button" className={mode === "month" ? "btn btn-primary" : "btn"} aria-pressed={mode === "month"} onClick={() => setMode("month")}>
              {t("finance.byMonth")}
            </button>
            <button type="button" className={mode === "range" ? "btn btn-primary" : "btn"} aria-pressed={mode === "range"} onClick={() => setMode("range")}>
              {t("finance.byRange")}
            </button>
          </div>
          {mode === "month" ? (
            <Field label={t("finance.month")}>
              <input className="field" type="month" value={month} onChange={(event) => event.target.value && setMonth(event.target.value)} />
            </Field>
          ) : (
            <div className="form-grid">
              <Field label={t("finance.from")}>
                <input className="field" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
              </Field>
              <Field label={t("finance.to")}>
                <input className="field" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
              </Field>
            </div>
          )}
        </>
      ) : null}
      <ErrorLine code={error} />
      {tab === "mutasi" ? (
        <div className="stack">
          <form className="panel stack mutasi-form" onSubmit={(event) => void save(event)}>
            <h2 style={{ fontSize: 22, fontWeight: 500, letterSpacing: "-0.02em" }}>{editingId ? t("finance.editMutasi") : t("finance.addMutasi")}</h2>
            <div className="mutasi-entry">
              <Field label={t("finance.date")}>
                <input className="field" type="date" required value={entryDate} onChange={(event) => setEntryDate(event.target.value)} />
              </Field>
              <Field label={t("finance.memo")}>
                <input className="field" value={memo} required onChange={(event) => setMemo(event.target.value)} />
              </Field>
              <Field label={t("finance.amount")}>
                <input
                  className="field mono"
                  inputMode="decimal"
                  autoComplete="off"
                  value={amount}
                  required
                  onChange={(event) => setAmount(formatAmountDots(event.target.value))}
                  onBlur={() => setAmount((current) => formatAmountDots(current))}
                />
              </Field>
              <Field label={t("finance.direction")}>
                <select className="field" value={direction} onChange={(event) => setDirection(event.target.value as "in" | "out")}>
                  <option value="in">{t("finance.creditCol")} · {t("finance.inflow")}</option>
                  <option value="out">{t("finance.debitCol")} · {t("finance.outflow")}</option>
                </select>
              </Field>
              <div className="row">
                <button className="btn btn-primary" type="submit" disabled={pending}>
                  {pending ? t("action.saving") : t("action.save")}
                </button>
                {editingId ? (
                  <button className="btn" type="button" disabled={pending} onClick={() => resetForm()}>
                    {t("action.cancel")}
                  </button>
                ) : null}
              </div>
            </div>
          </form>
          <section className="panel book mutasi-list">
            <div className="mutasi-toolbar">
              <div>
                <h2>{t("finance.cashflow")}</h2>
                <p className="field-hint">{t("finance.mutationHint")}</p>
              </div>
              <div className="period-switch" role="group" aria-label={t("finance.cashflow")}>
                <button type="button" className={mode === "month" ? "btn btn-primary" : "btn"} aria-pressed={mode === "month"} onClick={() => setMode("month")}>
                  {t("finance.byMonth")}
                </button>
                <button type="button" className={mode === "range" ? "btn btn-primary" : "btn"} aria-pressed={mode === "range"} onClick={() => setMode("range")}>
                  {t("finance.byRange")}
                </button>
              </div>
            </div>
            {mode === "month" ? (
              <Field label={t("finance.month")}>
                <input className="field" type="month" value={month} onChange={(event) => event.target.value && setMonth(event.target.value)} />
              </Field>
            ) : (
              <div className="form-grid">
                <Field label={t("finance.from")}>
                  <input className="field" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
                </Field>
                <Field label={t("finance.to")}>
                  <input className="field" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
                </Field>
              </div>
            )}
            {report ? (
              <div className="table-wrap">
                <table className="bank-mutasi">
                  <thead>
                    <tr>
                      <th>{t("finance.date")}</th>
                      <th>{t("finance.memo")}</th>
                      <th className="num">{t("finance.debitCol")}</th>
                      <th className="num">{t("finance.creditCol")}</th>
                      <th className="num">{t("finance.balanceCol")}</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="opening">
                      <td className="mono">{bankDate(report.from)}</td>
                      <td>{t("finance.openingRow")}</td>
                      <td className="num"></td>
                      <td className="num"></td>
                      <td className="num mono saldo">{money(report.cashflow.opening)}</td>
                      <td></td>
                    </tr>
                    {report.cashflow.movements.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="muted">{t("finance.noMovement")}</td>
                      </tr>
                    ) : (
                      withBalance(report.cashflow.opening, report.cashflow.movements).map((row) => (
                        <tr key={row.pairId}>
                          <td className="mono">{bankDate(row.workDate)}</td>
                          <td>{row.memo}</td>
                          <td className="num mono">{row.direction === "out" ? money(row.amount) : ""}</td>
                          <td className="num mono">{row.direction === "in" ? money(row.amount) : ""}</td>
                          <td className="num mono saldo">{money(row.balance)}</td>
                          <td>
                            {locked(row.workDate) ? (
                              <span className="muted">{t("finance.locked")}</span>
                            ) : (
                              <div className="row row-actions">
                                <button type="button" className="btn" disabled={pending} onClick={() => startEdit(row)}>
                                  {t("action.edit")}
                                </button>
                                <button type="button" className="btn" disabled={pending} onClick={() => void remove(row.pairId)}>
                                  {armedId === row.pairId ? t("finance.confirmDelete") : t("finance.delete")}
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                    <tr className="closing">
                      <td className="mono">{bankDate(report.to)}</td>
                      <td>{t("finance.closingRow")}</td>
                      <td className="num mono">{money(report.cashflow.outflow)}</td>
                      <td className="num mono">{money(report.cashflow.inflow)}</td>
                      <td className="num mono saldo">{money(report.cashflow.closing)}</td>
                      <td></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : null}
          </section>
        </div>
      ) : null}
      {report && tab === "income" ? (
        <section className="panel book">
          <h2>{t("finance.income")}</h2>
          <p className="muted">{t("finance.incomeIntro")}</p>
          <table className="statement">
            <tbody>
              <tr>
                <td>{t("finance.revenue")}</td>
                <td className="mono">{money(report.income.revenue)}</td>
              </tr>
              <tr>
                <td>{t("finance.cogs")}</td>
                <td className="mono">{money(report.income.cogs)}</td>
              </tr>
              <tr>
                <td>{t("finance.opex")}</td>
                <td className="mono">{money(report.income.expense)}</td>
              </tr>
              <tr className="total">
                <td>{t("finance.profit")}</td>
                <td className="mono">{money(report.income.profit)}</td>
              </tr>
            </tbody>
          </table>
        </section>
      ) : null}
      {report && tab === "balance" ? (
        <section className="panel book">
          <h2>{t("finance.balance")}</h2>
          <div className="balance-split">
            <div>
              <h3>{t("finance.assets")}</h3>
              <table className="statement">
                <tbody>
                  <tr>
                    <td>{t("finance.cash")}</td>
                    <td className="mono">{money(report.balance.cash)}</td>
                  </tr>
                  <tr>
                    <td>{t("finance.receivable")}</td>
                    <td className="mono">{money(report.balance.receivable)}</td>
                  </tr>
                  <tr>
                    <td>{t("finance.inventory")}</td>
                    <td className="mono">{money(report.balance.inventory)}</td>
                  </tr>
                  <tr className="total">
                    <td>{t("finance.total")}</td>
                    <td className="mono">{money(report.balance.assets)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div>
              <h3>{t("finance.liabilities")}</h3>
              <table className="statement">
                <tbody>
                  <tr>
                    <td>{t("finance.payable")}</td>
                    <td className="mono">{money(report.balance.payable)}</td>
                  </tr>
                  <tr className="total">
                    <td>{t("finance.total")}</td>
                    <td className="mono">{money(report.balance.liabilities)}</td>
                  </tr>
                </tbody>
              </table>
              <h3>{t("finance.equity")}</h3>
              <table className="statement">
                <tbody>
                  <tr>
                    <td>{t("finance.capital")}</td>
                    <td className="mono">{money(report.balance.capital)}</td>
                  </tr>
                  <tr>
                    <td>{t("finance.earnings")}</td>
                    <td className="mono">{money(report.balance.earnings)}</td>
                  </tr>
                  <tr className="total">
                    <td>{t("finance.total")}</td>
                    <td className="mono">{money(report.balance.equity)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <p className="field-hint" style={{ marginTop: 12 }}>
            {report.balance.balanced ? t("finance.balanced") : t("finance.unbalanced")}
          </p>
        </section>
      ) : null}
      <CloseBooks closedThrough={report?.closedThrough ?? null} onChanged={() => setReloadKey((value) => value + 1)} />
    </div>
  );
}
