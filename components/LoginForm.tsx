"use client";

import { useEffect, useState } from "react";
import { api, ClientError } from "@/lib/client";
import { errorKey } from "@/lib/i18n";
import { homeFor, type PublicUser, type Role } from "@/lib/types";
import { Brand, Field, LocaleTools } from "./ui";
import { useI18n } from "./Providers";

const DEMOS: { email: string; role: Role; name: string; shift?: 1 | 2 }[] = [
  { email: "rina@swm.local", role: "operator", name: "Rina Hartono", shift: 1 },
  { email: "budi@swm.local", role: "operator", name: "Budi Santoso", shift: 2 },
  { email: "sari@rsud.local", role: "hospital_management", name: "Sari Wijaya" },
  { email: "agus@swm.local", role: "company", name: "Agus Pratama" },
  { email: "maya@swm.local", role: "admin", name: "Maya Lestari" },
];

export function LoginForm() {
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const showDemo = process.env.NEXT_PUBLIC_DEMO_LOGIN === "true";

  useEffect(() => {
    document.title = `${t("action.signIn")} · SWM`;
  }, [t]);

  async function submit(nextEmail: string, nextPassword: string) {
    setPending(true);
    setError(null);
    try {
      const result = await api<{ user: PublicUser }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: nextEmail, password: nextPassword }),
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
          </ul>
        </div>
      </section>
      <section className="login-panel">
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            void submit(email, password);
          }}
        >
          <Field label={t("login.email")}>
            <input className="field" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} />
          </Field>
          <Field label={t("login.password")}>
            <input className="field" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
          </Field>
          {error ? (
            <p className="field-error" role="alert">
              {t(errorKey(error))}
            </p>
          ) : null}
          <button className="btn btn-primary" type="submit" disabled={pending}>
            {pending ? t("action.saving") : t("action.signIn")}
          </button>
        </form>
        {showDemo ? (
          <div className="stack">
            <div>
              <p className="kicker">{t("login.demo")}</p>
              <p className="field-hint">{t("login.demoHint")}</p>
            </div>
            {DEMOS.map((demo) => (
              <button
                key={demo.email}
                type="button"
                className="btn"
                disabled={pending}
                onClick={() => {
                  setEmail(demo.email);
                  setPassword("demo1234");
                  void submit(demo.email, "demo1234");
                }}
              >
                <span className="spread" style={{ width: "100%" }}>
                  <span>
                    {demo.name}
                    {demo.shift ? ` · ${demo.shift === 1 ? t("shift.1") : t("shift.2")}` : ""}
                  </span>
                  <span className="muted">{t(demo.role === "operator" ? "role.operator" : demo.role === "hospital_management" ? "role.hospital_management" : demo.role === "company" ? "role.company" : "role.admin")}</span>
                </span>
              </button>
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}
