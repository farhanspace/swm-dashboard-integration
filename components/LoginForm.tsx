"use client";

import { useEffect, useState } from "react";
import { api, ClientError } from "@/lib/client";
import { DEMO_ACCOUNTS, type DemoAccount } from "@/lib/demo";
import { errorKey } from "@/lib/i18n";
import { homeFor, type PublicUser } from "@/lib/types";
import { Brand, Field, LocaleTools } from "./ui";
import { useI18n } from "./Providers";

export function LoginForm() {
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const showDemo =
    process.env.NEXT_PUBLIC_DEMO_LOGIN === "true" ||
    (process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_DEMO_LOGIN !== "false");

  useEffect(() => {
    document.title = `${t("action.signIn")} · SWM`;
  }, [t]);

  async function submit(body: { email?: string; username?: string; password?: string }) {
    setPending(true);
    setError(null);
    try {
      const result = await api<{ user: PublicUser }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify(body),
      });
      window.location.href = homeFor(result.user.role);
    } catch (err) {
      setError(err instanceof ClientError ? err.code : "SERVER");
      setPending(false);
    }
  }

  function accountMeta(account: DemoAccount) {
    const role = t(`role.${account.role}`);
    if (!account.shift) return role;
    return `${role} · ${account.shift === 1 ? t("shift.1") : t("shift.2")}`;
  }

  return (
    <div className="login-screen">
      <section className="login-copy">
        <div className="spread">
          <Brand />
          <LocaleTools />
        </div>
        <h1 className="login-title">{t("login.title")}</h1>
        <p className="lede">{t("login.lead")}</p>
        <div>
          <p className="kicker">{t("login.who")}</p>
          <ul className="role-list">
            <li>
              <b>{t("role.operator")}</b>
              <span>{t("login.operatorLine")}</span>
            </li>
            <li>
              <b>{t("role.hospital_management")}</b>
              <span>{t("login.hospitalLine")}</span>
            </li>
            <li>
              <b>{t("role.company")}</b>
              <span>{t("login.companyLine")}</span>
            </li>
            <li>
              <b>{t("role.admin")}</b>
              <span>{t("login.adminLine")}</span>
            </li>
            <li>
              <b>{t("role.monitor")}</b>
              <span>{t("login.monitorLine")}</span>
            </li>
          </ul>
        </div>
      </section>
      <section className="login-panel">
        {showDemo ? (
          <div className="stack">
            <div>
              <p className="kicker">{t("login.demo")}</p>
              <p className="field-hint">{t("login.demoHint")}</p>
            </div>
            {DEMO_ACCOUNTS.map((account) => (
              <button
                key={account.username}
                type="button"
                className="btn account-btn"
                disabled={pending}
                onClick={() => void submit({ username: account.username })}
              >
                <span>
                  <span className="account-name">{account.name}</span>
                  <span className="account-meta">{accountMeta(account)}</span>
                </span>
                <span className="muted">{t("action.signIn")}</span>
              </button>
            ))}
          </div>
        ) : null}
        {error ? (
          <p className="field-error" role="alert">
            {t(errorKey(error))}
          </p>
        ) : null}
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            void submit(showDemo ? { username, password } : { email, password });
          }}
        >
          {showDemo ? <p className="kicker">{t("login.or")}</p> : null}
          {showDemo ? (
            <Field label={t("login.username")}>
              <input className="field" autoComplete="username" required value={username} onChange={(event) => setUsername(event.target.value)} />
            </Field>
          ) : (
            <Field label={t("login.email")}>
              <input className="field" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} />
            </Field>
          )}
          <Field label={t("login.password")}>
            <input className="field" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
          </Field>
          <button className="btn btn-primary" type="submit" disabled={pending}>
            {pending ? t("action.saving") : t("action.signIn")}
          </button>
        </form>
      </section>
    </div>
  );
}
