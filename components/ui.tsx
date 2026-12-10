"use client";

import { errorKey } from "@/lib/i18n";
import { useI18n } from "./Providers";

export function Brand() {
  const { t } = useI18n();
  return (
    <span className="brand">
      <span className="ledger" aria-hidden="true">
        <span />
        <span />
      </span>
      <span>
        <span className="brand-name">
          SWM <em>Fill log</em>
        </span>
        <span className="brand-line">{t("shell.line")}</span>
      </span>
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
        className="btn icon-btn"
        aria-label={nextTheme === "dark" ? t("theme.toDark") : t("theme.toLight")}
        onClick={() => setTheme(nextTheme)}
      >
        {theme === "dark" ? <SunIcon /> : <MoonIcon />}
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
