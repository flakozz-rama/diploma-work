"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { DEFAULT_LOCALE, isLocale, LOCALE_TAG, type Locale } from "@/i18n/locales";
import { getMessages, type Messages } from "@/i18n";

type I18nContextValue = {
  locale: Locale;
  localeTag: string;
  setLocale: (locale: Locale) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
};

const I18nContext = createContext<I18nContextValue | null>(null);

const STORAGE_KEY = "aigympro_locale";

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(DEFAULT_LOCALE);
  const [messages, setMessages] = useState<Messages>(() => getMessages(DEFAULT_LOCALE));

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored && isLocale(stored)) {
        setLocaleState(stored);
        setMessages(getMessages(stored));
        document.documentElement.lang = stored;
        return;
      }
      // If not stored, try to infer from browser.
      const nav = (navigator.languages?.[0] || navigator.language || "").toLowerCase();
      const inferred: Locale =
        nav.startsWith("kk") || nav.startsWith("kz") ? "kz" : nav.startsWith("en") ? "en" : "ru";
      setLocaleState(inferred);
      setMessages(getMessages(inferred));
      document.documentElement.lang = inferred;
    } catch {
      // ignore
    }
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    setMessages(getMessages(next));
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore
    }
    // Keep <html lang> in sync for accessibility and input methods.
    try {
      document.documentElement.lang = next;
    } catch {
      // ignore
    }
  }, []);

  const t = useCallback((key: string, vars?: Record<string, string | number>) => {
    const template = messages[key] ?? key;
    if (!vars) return template;
    return template.replace(/\{(\w+)\}/g, (_, k: string) => {
      const v = vars[k];
      return v == null ? `{${k}}` : String(v);
    });
  }, [messages]);

  const localeTag = LOCALE_TAG[locale] ?? LOCALE_TAG.ru;
  const value = useMemo<I18nContextValue>(() => ({ locale, localeTag, setLocale, t }), [locale, localeTag, setLocale, t]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n must be used within I18nProvider");
  }
  return ctx;
}
