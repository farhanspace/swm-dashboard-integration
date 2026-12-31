"use client";

import { useState } from "react";
import { errorKey } from "@/lib/i18n";
import { useI18n } from "./Providers";

export function Brand() {
  return (
    <span className="brand">
      <img className="brand-logo brand-logo-on-dark" src="/swmmedical-logo.png" alt="SWM Medical" width={220} height={72} />
      <img className="brand-logo brand-logo-on-light" src="/swmmedical-logo-light.png" alt="" width={220} height={72} />
    </span>
  );
}

export function LocaleTools() {
  const { lang, setLang, theme, setTheme, t } = useI18n();
  const nextTheme = theme === "dark" ? "light" : "dark";
  return (
    <div className="row no-print">
      <button type="button" className={lang === "id" ? "text-btn is-on" : "text-btn"} onClick={() => setLang("id")} aria-pressed={lang === "id"}>
        ID
      </button>
      <button type="button" className={lang === "en" ? "text-btn is-on" : "text-btn"} onClick={() => setLang("en")} aria-pressed={lang === "en"}>
        EN
      </button>
      <button
        type="button"
        className="btn theme-btn"
        aria-label={nextTheme === "dark" ? t("theme.toDark") : t("theme.toLight")}
        onClick={() => setTheme(nextTheme)}
      >
        {theme === "dark" ? <SunIcon /> : <MoonIcon />}
        <span>{theme === "dark" ? t("theme.dark") : t("theme.light")}</span>
      </button>
    </div>
  );
}

function MoonIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
      <path d="M20 14.5A8 8 0 1 1 9.5 4 6.5 6.5 0 0 0 20 14.5Z" />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 3v2M12 19v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M3 12h2M19 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}

export function PasswordInput({
  value,
  onChange,
  autoComplete,
  required,
}: {
  value: string;
  onChange: (value: string) => void;
  autoComplete?: string;
  required?: boolean;
}) {
  const { t } = useI18n();
  const [visible, setVisible] = useState(false);
  return (
    <span className="password-field">
      <input
        className="field"
        type={visible ? "text" : "password"}
        autoComplete={autoComplete}
        required={required}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <button
        type="button"
        className="password-toggle"
        aria-label={visible ? t("password.hide") : t("password.show")}
        aria-pressed={visible}
        onClick={() => setVisible((current) => !current)}
      >
        {visible ? <EyeOffIcon /> : <EyeIcon />}
      </button>
    </span>
  );
}

function EyeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
      <path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="2.5" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
      <path d="M3 3l18 18" />
      <path d="M10.6 10.6A2.5 2.5 0 0 0 12 14.5a2.5 2.5 0 0 0 2.4-1.8" />
      <path d="M6.1 6.4C4 8 2.5 12 2.5 12s3.5 6.5 9.5 6.5c1.7 0 3.2-.4 4.5-1" />
      <path d="M9.9 5.7A10 10 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-3.2 3.7" />
    </svg>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="field-block">
      <span className="field-label">{label}</span>
      {children}
      {error ? (
        <span className="field-error" role="alert">
          {error}
        </span>
      ) : hint ? (
        <span className="field-hint">{hint}</span>
      ) : null}
    </label>
  );
}

export function StatusMark({
  tone,
  children,
}: {
  tone: "ok" | "warn" | "danger" | "neutral" | "info";
  children: React.ReactNode;
}) {
  return (
    <span className={tone === "neutral" ? "mark" : `mark mark-${tone}`}>
      <i aria-hidden="true" />
      {children}
    </span>
  );
}

export function ErrorLine({ code }: { code: string | null }) {
  const { t } = useI18n();
  if (!code) return null;
  return (
    <p className="field-error" role="alert">
      {t(errorKey(code))}
    </p>
  );
}
