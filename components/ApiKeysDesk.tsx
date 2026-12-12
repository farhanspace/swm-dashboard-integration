"use client";

import { useEffect, useState } from "react";
import { api, ClientError } from "@/lib/client";
import { DEMO_API_KEY } from "@/lib/demo";
import { useI18n } from "./Providers";
import { ErrorLine, Field } from "./ui";

type KeyRow = {
  id: string;
  name: string;
  keyPrefix: string;
  createdAt: string;
  lastUsedAt: string | null;
};

export function ApiKeysDesk() {
  const { t } = useI18n();
  const [keys, setKeys] = useState<KeyRow[]>([]);
  const [name, setName] = useState("");
  const [createdToken, setCreatedToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [syncPending, setSyncPending] = useState(false);
  const [syncNote, setSyncNote] = useState<string | null>(null);

  useEffect(() => {
    document.title = `${t("apikeys.title")} · SWM`;
  }, [t]);

  async function load() {
    const result = await api<{ keys: KeyRow[] }>("/api/api-keys");
    setKeys(result.keys);
  }

  useEffect(() => {
    void load().catch((err: unknown) => setError(err instanceof ClientError ? err.code : "SERVER"));
  }, []);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setCreatedToken(null);
    try {
      const result = await api<{ key: KeyRow & { token: string } }>("/api/api-keys", {
        method: "POST",
        body: JSON.stringify({ name }),
      });
      setCreatedToken(result.key.token);
      setName("");
      await load();
    } catch (err) {
      setError(err instanceof ClientError ? err.code : "SERVER");
    } finally {
      setPending(false);
    }
  }

  async function revoke(id: string) {
    setError(null);
    try {
      await api("/api/api-keys?id=" + encodeURIComponent(id), { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err instanceof ClientError ? err.code : "SERVER");
    }
  }

  async function syncCloud() {
    setSyncPending(true);
    setSyncNote(null);
    setError(null);
    try {
      const result = await api<{ ok: boolean; r2: boolean; d1: boolean; month: string }>("/api/cloud-sync", { method: "POST" });
      setSyncNote(t("apikeys.synced", { month: result.month, r2: result.r2 ? "R2" : "-", d1: result.d1 ? "D1" : "-" }));
    } catch (err) {
      setError(err instanceof ClientError ? err.code : "SERVER");
    } finally {
      setSyncPending(false);
    }
  }

  return (
    <div className="stack">
      <div>
        <h1 style={{ fontSize: 32, letterSpacing: "-0.02em", fontWeight: 500 }}>{t("apikeys.title")}</h1>
        <p className="muted">{t("apikeys.intro")}</p>
      </div>
      <div className="stack" style={{ gap: 8 }}>
        <p className="field-hint mono">GET /api/health</p>
        <p className="field-hint mono">GET /api/v1/monitoring/profit?month=YYYY-MM</p>
        <p className="field-hint">{t("apikeys.headerHint")}</p>
        {process.env.NEXT_PUBLIC_DEMO_LOGIN === "true" ? (
          <p className="field-hint">
            {t("apikeys.trialKey")}: <span className="mono">{DEMO_API_KEY}</span>
          </p>
        ) : null}
      </div>
      <form className="row" onSubmit={(event) => void create(event)}>
        <Field label={t("apikeys.name")}>
          <input className="field" value={name} onChange={(event) => setName(event.target.value)} placeholder={t("apikeys.nameHint")} required minLength={2} />
        </Field>
        <button className="btn btn-primary" type="submit" disabled={pending} style={{ alignSelf: "end" }}>
          {pending ? t("action.saving") : t("apikeys.create")}
        </button>
      </form>
      {createdToken ? (
        <div className="stack" style={{ gap: 6, padding: "12px 14px", border: "1px solid var(--line)", borderRadius: 8 }}>
          <p className="kicker">{t("apikeys.copyOnce")}</p>
          <p className="mono" style={{ wordBreak: "break-all" }}>
            {createdToken}
          </p>
        </div>
      ) : null}
      <ErrorLine code={error} />
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>{t("apikeys.name")}</th>
              <th>{t("apikeys.prefix")}</th>
              <th>{t("apikeys.created")}</th>
              <th>{t("apikeys.lastUsed")}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {keys.length === 0 ? (
              <tr>
                <td colSpan={5}>{t("empty.table")}</td>
              </tr>
            ) : (
              keys.map((row) => (
                <tr key={row.id}>
                  <td>{row.name}</td>
                  <td className="mono">{row.keyPrefix}…</td>
                  <td className="mono">{row.createdAt.slice(0, 10)}</td>
                  <td className="mono">{row.lastUsedAt ? row.lastUsedAt.slice(0, 10) : "—"}</td>
                  <td>
                    <button type="button" className="btn" onClick={() => void revoke(row.id)}>
                      {t("apikeys.revoke")}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div className="row">
        <button type="button" className="btn" disabled={syncPending} onClick={() => void syncCloud()}>
          {syncPending ? t("action.saving") : t("apikeys.syncCloud")}
        </button>
        {syncNote ? <p className="field-hint">{syncNote}</p> : null}
      </div>
    </div>
  );
}
