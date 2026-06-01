export const SUPPORTED_LOCALES = ["ru", "en", "kz"] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "ru";

export function isLocale(value: string): value is Locale {
  return (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

// BCP 47 tags for Intl.DateTimeFormat / toLocaleString.
export const LOCALE_TAG: Record<Locale, string> = {
  ru: "ru-RU",
  en: "en-US",
  kz: "kk-KZ",
};

