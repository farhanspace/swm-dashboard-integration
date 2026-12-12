"use client";

import { useEffect, useState } from "react";
import { api, ClientError } from "@/lib/client";
import { todayJakarta } from "@/lib/dates";
import { ACCOUNTS, type AccountCode, type CashMovement } from "@/lib/finance";
import { CloseBooks } from "./CloseBooks";
import { useI18n } from "./Providers";
import { ErrorLine, Field } from "./ui";
import type { MessageKey } from "@/lib/i18n";

type Report = {
  from: string;
  to: string;
  closedThrough: string | null;
  income: { revenue: number; cogs: number; expense: number; profit: number };
  cashflow: {
    opening: number;
    inflow: number;
    outflow: number;
    closing: number;
    movements: CashMovement[];
  };
};

const accountKey: Record<string, MessageKey> = {
  cash: "finance.cash",
  receivable: "finance.receivable",
  inventory: "finance.inventory",
  payable: "finance.payable",
  capital: "finance.capital",
  revenue: "finance.revenue",
  cogs: "finance.cogs",
  expense: "finance.opex",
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

export function IncomeDesk() {
  const { t } = useI18n();
  const today = todayJakarta();
  const [mode, setMode] = useState<"month" | "range">("month");
  const [month, setMonth] = useState(today.slice(0, 7));
  const [from, setFrom] = useState(`${today.slice(0, 7)}-01`);
  const [to, setTo] = useState(today);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [pending, setPending] = useState(false);
  const [memo, setMemo] = useState("");
  const [amount, setAmount] = useState("");
  const [entryDate, setEntryDate] = useState(today);
  const [debit, setDebit] = useState<AccountCode>("cash");
  const [credit, setCredit] = useState<AccountCode>("revenue");

  useEffect(() => {
    document.title = `${t("finance.income")} · SWM`;
  }, [t]);

  useEffect(() => {
    if (mode === "range" && from > to) {
      setError("VALIDATION");
      setReport(null);
      return;
    }
    const query = mode === "month" ? `month=${month}` : `from=${from}&to=${to}`;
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
  }, [mode, month, from, to, reloadKey]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const parsed = Number(amount.replace(/\D/g, ""));
    if (!memo.trim() || !Number.isInteger(parsed) || parsed <= 0 || debit === credit) {
      setError("VALIDATION");
      return;
    }
    setPending(true);
    setError(null);
    try {
      await api("/api/finance", {
        method: "POST",
        body: JSON.stringify({ workDate: entryDate, memo: memo.trim(), amount: parsed, debit, credit }),
      });
      setMemo("");
      setAmount("");
      setReloadKey((value) => value + 1);
    } catch (err) {
      setError(err instanceof ClientError ? err.code : "SERVER");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="stack">
      <div>
        <h1 style={{ fontSize: 32, letterSpacing: "-0.02em", fontWeight: 500 }}>{t("finance.income")}</h1>
        <p className="muted">{t("finance.cashflowIntro")}</p>
      </div>
      <div className="period-switch" role="group" aria-label={t("finance.cashflow")}>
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
      <ErrorLine code={error} />
      {report ? (
        <div className="books">
          <section className="panel book">
            <h2>{t("finance.cashflow")}</h2>
            <table className="statement">
              <tbody>
                <tr>
                  <td>{t("finance.opening")}</td>
                  <td className="mono">{money(report.cashflow.opening)}</td>
                </tr>
              </tbody>
            </table>
            {report.cashflow.movements.length === 0 ? (
              <p className="muted">{t("finance.noMovement")}</p>
            ) : (
              <div className="table-wrap">
                <table className="data">
                  <thead>
                    <tr>
                      <th>{t("finance.date")}</th>
                      <th>{t("finance.memo")}</th>
                      <th>{t("finance.contra")}</th>
                      <th className="num">{t("finance.inflow")}</th>
                      <th className="num">{t("finance.outflow")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.cashflow.movements.map((row, index) => (
                      <tr key={`${row.workDate}-${row.memo}-${index}`}>
                        <td className="mono">{row.workDate}</td>
                        <td>{row.memo}</td>
                        <td>{accountKey[row.contra] ? t(accountKey[row.contra]) : "—"}</td>
                        <td className="num mono">{row.direction === "in" ? money(row.amount) : ""}</td>
                        <td className="num mono">{row.direction === "out" ? money(row.amount) : ""}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <table className="statement">
              <tbody>
                <tr>
                  <td>{t("finance.inflow")}</td>
                  <td className="mono">{money(report.cashflow.inflow)}</td>
                </tr>
                <tr>
                  <td>{t("finance.outflow")}</td>
                  <td className="mono">{money(report.cashflow.outflow)}</td>
                </tr>
                <tr className="total">
                  <td>{t("finance.closing")}</td>
                  <td className="mono">{money(report.cashflow.closing)}</td>
                </tr>
              </tbody>
            </table>
          </section>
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
        </div>
      ) : null}
      <CloseBooks closedThrough={report?.closedThrough ?? null} onChanged={() => setReloadKey((value) => value + 1)} />
      <form className="panel stack" onSubmit={(event) => void save(event)}>
        <h2 style={{ fontSize: 22, fontWeight: 500, letterSpacing: "-0.02em" }}>{t("finance.add")}</h2>
        <div className="form-grid">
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
          <Field label={t("finance.debit")}>
            <select className="field" value={debit} onChange={(event) => setDebit(event.target.value as AccountCode)}>
              {ACCOUNTS.map((account) => (
                <option key={account.code} value={account.code}>
                  {t(accountKey[account.code])}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("finance.credit")}>
            <select className="field" value={credit} onChange={(event) => setCredit(event.target.value as AccountCode)}>
              {ACCOUNTS.map((account) => (
                <option key={account.code} value={account.code}>
                  {t(accountKey[account.code])}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <button className="btn btn-primary" type="submit" disabled={pending} style={{ alignSelf: "start" }}>
          {pending ? t("action.saving") : t("action.save")}
        </button>
      </form>
    </div>
  );
}
