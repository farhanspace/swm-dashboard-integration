"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { dictionaries, translate, type Lang, type MessageKey } from "@/lib/i18n";

type Theme = "light" | "dark";

type I18nValue = {
  lang: Lang;
  theme: Theme;
  setLang: (lang: Lang) => void;
  setTheme: (theme: Theme) => void;
  t: (key: MessageKey, vars?: Record<string, string | number>) => string;
};

const I18nContext = createContext<I18nValue | null>(null);

function writeCookie(name: string, value: string) {
  document.cookie = `${name}=${value};path=/;max-age=31536000;samesite=lax`;
}

export function Providers({
  initialLang,
  initialTheme,
  children,
}: {
  initialLang: Lang;
  initialTheme: Theme;
  children: React.ReactNode;
}) {
  const [lang, setLangState] = useState<Lang>(initialLang);
  const [theme, setThemeState] = useState<Theme>(initialTheme);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    writeCookie("swm_lang", next);
    document.documentElement.lang = next;
  }, []);

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
    writeCookie("swm_theme", next);
    document.documentElement.classList.toggle("dark", next === "dark");
  }, []);

  const t = useCallback(
    (key: MessageKey, vars?: Record<string, string | number>) => translate(lang, key, vars),
    [lang],
  );

  return <I18nContext.Provider value={{ lang, theme, setLang, setTheme, t }}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const value = useContext(I18nContext);
  if (!value) throw new Error("Missing providers");
  return value;
}

export function useDictionary() {
  const { lang } = useI18n();
  return dictionaries[lang];
}
