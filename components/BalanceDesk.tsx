"use client";

import { useEffect, useState } from "react";
import { api, ClientError } from "@/lib/client";
import { todayJakarta } from "@/lib/dates";
import { CloseBooks } from "./CloseBooks";
import { useI18n } from "./Providers";
import { ErrorLine, Field } from "./ui";

type Report = {
  closedThrough: string | null;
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

function money(value: number) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);
}

export function BalanceDesk() {
  const { t } = useI18n();
  const [asOf, setAsOf] = useState(todayJakarta());
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    document.title = `${t("finance.balance")} · SWM`;
  }, [t]);

  useEffect(() => {
    let cancel = false;
    setError(null);
    api<Report>(`/api/finance?asOf=${asOf}`)
      .then((result) => {
        if (!cancel) setReport(result);
      })
      .catch((err: unknown) => {
        if (!cancel) setError(err instanceof ClientError ? err.code : "SERVER");
      });
    return () => {
      cancel = true;
    };
  }, [asOf, reloadKey]);

  return (
    <div className="stack">
      <div>
        <h1 style={{ fontSize: 32, letterSpacing: "-0.02em", fontWeight: 500 }}>{t("finance.balance")}</h1>
        <p className="muted">{t("finance.balanceIntro")}</p>
      </div>
      <Field label={t("finance.position")}>
        <input className="field" type="date" value={asOf} onChange={(event) => event.target.value && setAsOf(event.target.value)} />
      </Field>
      <ErrorLine code={error} />
      {report ? (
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
