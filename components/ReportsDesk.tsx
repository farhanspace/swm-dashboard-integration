"use client";

import { useEffect, useState } from "react";
import { api, ClientError } from "@/lib/client";
import { todayJakarta } from "@/lib/dates";
import { ACCOUNTS, type AccountCode } from "@/lib/finance";
import { useI18n } from "./Providers";
import { ErrorLine, Field } from "./ui";

type Statement = {
  month: string;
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
};

const accountKey = {
  cash: "finance.cash",
  receivable: "finance.receivable",
  inventory: "finance.inventory",
  payable: "finance.payable",
  capital: "finance.capital",
  revenue: "finance.revenue",
  cogs: "finance.cogs",
  expense: "finance.opex",
} as const;

function money(value: number) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);
}

export function ReportsDesk() {
  const { t } = useI18n();
  const [month, setMonth] = useState(todayJakarta().slice(0, 7));
  const [report, setReport] = useState<Statement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [memo, setMemo] = useState("");
  const [amount, setAmount] = useState("");
  const [debit, setDebit] = useState<AccountCode>("cash");
  const [credit, setCredit] = useState<AccountCode>("revenue");

  useEffect(() => {
    document.title = `${t("finance.title")} · SWM`;
  }, [t]);

  useEffect(() => {
    let cancel = false;
    setError(null);
    api<Statement>(`/api/finance?month=${month}`)
      .then((result) => {
        if (!cancel) setReport(result);
      })
      .catch((err: unknown) => {
        if (!cancel) setError(err instanceof ClientError ? err.code : "SERVER");
      });
    return () => {
      cancel = true;
    };
  }, [month]);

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
        body: JSON.stringify({ workDate: `${month}-01`, memo: memo.trim(), amount: parsed, debit, credit }),
      });
      setMemo("");
      setAmount("");
      setReport(await api<Statement>(`/api/finance?month=${month}`));
    } catch (err) {
      setError(err instanceof ClientError ? err.code : "SERVER");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="stack">
      <div>
        <h1 style={{ fontSize: 32, letterSpacing: "-0.02em", fontWeight: 500 }}>{t("finance.title")}</h1>
        <p className="muted">{t("finance.intro")}</p>
        <label className="field-block" style={{ width: 180, marginTop: 16 }}>
          <span className="field-label">{t("finance.month")}</span>
          <input className="field" type="month" value={month} onChange={(event) => event.target.value && setMonth(event.target.value)} />
        </label>
      </div>
      <ErrorLine code={error} />
      {report ? (
        <div className="books">
          <section className="panel book">
            <h2>{t("finance.income")}</h2>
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
            <p className="field-hint" style={{ marginTop: 12 }}>{report.balance.balanced ? t("finance.balanced") : t("finance.unbalanced")}</p>
          </section>
        </div>
      ) : null}
      <form className="panel stack" onSubmit={(event) => void save(event)}>
        <h2 style={{ fontSize: 22, fontWeight: 500, letterSpacing: "-0.02em" }}>{t("finance.add")}</h2>
        <div className="form-grid">
          <Field label={t("finance.memo")}>
            <input className="field" value={memo} required onChange={(event) => setMemo(event.target.value)} />
          </Field>
          <Field label={t("finance.amount")}>
            <input className="field mono" inputMode="numeric" value={amount} required onChange={(event) => setAmount(event.target.value)} />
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
