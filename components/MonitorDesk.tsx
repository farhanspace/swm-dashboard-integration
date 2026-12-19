"use client";

import { useEffect, useState } from "react";
import { api, ClientError } from "@/lib/client";
import { DEMO_API_KEY } from "@/lib/demo";
import { useI18n } from "./Providers";
import { ErrorLine, Field, StatusMark } from "./ui";

type ClientRow = {
  id: string;
  name: string;
  baseUrl: string;
  apiKeyMasked: string;
  active: boolean;
  lastHealth: { ok?: boolean; database?: string; latencyMs?: number } | null;
  lastProfit: { month?: string; income?: { revenue: number; cogs: number; expense: number; profit: number } } | null;
  lastCheckedAt: string | null;
  lastError: string | null;
};

function money(n: number) {
  return new Intl.NumberFormat("id-ID").format(n);
}

export function MonitorDesk() {
  const { t } = useI18n();
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [name, setName] = useState("SWM");
  const [baseUrl, setBaseUrl] = useState("");
  const [apiKey, setApiKey] = useState(DEMO_API_KEY);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [probing, setProbing] = useState<string | null>(null);

  useEffect(() => {
    document.title = `${t("monitor.title")} · SWM`;
    if (typeof window !== "undefined" && !baseUrl) {
      setBaseUrl(window.location.origin);
    }
  }, [t, baseUrl]);

  async function load() {
    const result = await api<{ clients: ClientRow[] }>("/api/monitor/clients");
    setClients(result.clients);
  }

  useEffect(() => {
    void load().catch((err: unknown) => setError(err instanceof ClientError ? err.code : "SERVER"));
  }, []);

  async function addClient(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      await api("/api/monitor/clients", {
        method: "POST",
        body: JSON.stringify({ name, baseUrl, apiKey }),
      });
      setApiKey(DEMO_API_KEY);
      await load();
    } catch (err) {
      setError(err instanceof ClientError ? err.code : "SERVER");
    } finally {
      setPending(false);
    }
  }

  async function probe(id: string) {
    setProbing(id);
    setError(null);
    try {
      await api(`/api/monitor/clients/${id}/probe`, { method: "POST" });
      await load();
    } catch (err) {
      setError(err instanceof ClientError ? err.code : "SERVER");
    } finally {
      setProbing(null);
    }
  }

  async function remove(id: string) {
    setError(null);
    try {
      await api(`/api/monitor/clients/${id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err instanceof ClientError ? err.code : "SERVER");
    }
  }

  return (
    <div className="stack">
      <div>
        <h1 style={{ fontSize: 32, letterSpacing: "-0.02em", fontWeight: 500 }}>{t("monitor.title")}</h1>
        <p className="muted">{t("monitor.intro")}</p>
      </div>
      <form className="stack" onSubmit={(event) => void addClient(event)}>
        <div className="row">
          <Field label={t("monitor.clientName")}>
            <input className="field" value={name} onChange={(event) => setName(event.target.value)} required />
          </Field>
          <Field label={t("monitor.baseUrl")}>
            <input className="field mono" value={baseUrl} onChange={(event) => setBaseUrl(event.target.value)} required placeholder="https://swm-fill-log.ecomiraicode.workers.dev" />
          </Field>
        </div>
        <div className="row">
          <Field label={t("monitor.apiKey")}>
            <input className="field mono" value={apiKey} onChange={(event) => setApiKey(event.target.value)} required />
          </Field>
          <button className="btn btn-primary" type="submit" disabled={pending} style={{ alignSelf: "end" }}>
            {pending ? t("action.saving") : t("monitor.add")}
          </button>
        </div>
      </form>
      <ErrorLine code={error} />
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>{t("monitor.clientName")}</th>
              <th>{t("monitor.health")}</th>
              <th className="num">{t("monitor.profit")}</th>
              <th>{t("monitor.checked")}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {clients.length === 0 ? (
              <tr>
                <td colSpan={5}>{t("empty.table")}</td>
              </tr>
            ) : (
              clients.map((row) => (
                <tr key={row.id}>
                  <td>
                    <strong>{row.name}</strong>
                    <div className="field-hint mono">{row.baseUrl}</div>
                    <div className="field-hint mono">{row.apiKeyMasked}</div>
                    {row.lastError ? <div className="field-error">{row.lastError}</div> : null}
                  </td>
                  <td>
                    {row.lastHealth ? (
                      <StatusMark tone={row.lastHealth.ok ? "ok" : "danger"}>
                        {row.lastHealth.ok ? t("monitor.up") : t("monitor.down")}
                        {row.lastHealth.latencyMs != null ? ` · ${row.lastHealth.latencyMs}ms` : ""}
                      </StatusMark>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="num mono">
                    {row.lastProfit?.income ? money(row.lastProfit.income.profit) : "—"}
                    {row.lastProfit?.month ? <div className="field-hint">{row.lastProfit.month}</div> : null}
                  </td>
                  <td className="mono">{row.lastCheckedAt ? row.lastCheckedAt.slice(0, 19).replace("T", " ") : "—"}</td>
                  <td>
                    <div className="row" style={{ gap: 8 }}>
                      <button type="button" className="btn btn-primary" disabled={probing === row.id} onClick={() => void probe(row.id)}>
                        {probing === row.id ? t("action.saving") : t("monitor.refresh")}
                      </button>
                      <button type="button" className="btn" onClick={() => void remove(row.id)}>
                        {t("monitor.remove")}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
