"use client";

import { useEffect, useState } from "react";
import { api, ClientError } from "@/lib/client";
import { errorKey } from "@/lib/i18n";
import { homeFor, type PublicUser } from "@/lib/types";
import { Brand, Field, LocaleTools, PasswordInput } from "./ui";
import { useI18n } from "./Providers";

export function LoginForm() {
  const { t } = useI18n();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    document.title = `${t("action.signIn")} · SWM`;
  }, [t]);

  async function submit(body: { username: string; password: string }) {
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
        {error ? (
          <p className="field-error" role="alert">
            {t(errorKey(error))}
          </p>
        ) : null}
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            void submit({ username, password });
          }}
        >
          <Field label={t("login.username")}>
            <input className="field" autoComplete="username" required value={username} onChange={(event) => setUsername(event.target.value)} />
          </Field>
          <Field label={t("login.password")}>
            <PasswordInput autoComplete="current-password" required value={password} onChange={setPassword} />
          </Field>
          <button className="btn btn-primary" type="submit" disabled={pending}>
            {pending ? t("action.saving") : t("action.signIn")}
          </button>
        </form>
      </section>
    </div>
  );
}
