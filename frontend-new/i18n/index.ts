import type { Locale } from "./locales";

import en from "./messages/en.json";
import ru from "./messages/ru.json";
import kz from "./messages/kz.json";

export type Messages = Record<string, string>;

const MESSAGES: Record<Locale, Messages> = {
  en,
  ru,
  kz,
};

export function getMessages(locale: Locale): Messages {
  return MESSAGES[locale] ?? MESSAGES.ru;
}

