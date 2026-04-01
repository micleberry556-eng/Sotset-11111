"use client";
import { useCallback, useState } from "react";
import ru from "@/i18n/ru.json";
import en from "@/i18n/en.json";

type Locale = "ru" | "en";
type Messages = typeof ru;

const messages: Record<Locale, Messages> = { ru, en };

/**
 * Lightweight i18n hook.
 *
 * Usage:
 *   const { t, locale, setLocale } = useI18n();
 *   t("nav.feed")  // "Лента" or "Feed"
 */
export function useI18n() {
  const [locale, setLocale] = useState<Locale>("ru");

  const t = useCallback(
    (key: string): string => {
      const parts = key.split(".");
      let value: Record<string, unknown> | string | undefined = messages[locale];
      for (const part of parts) {
        if (typeof value !== "object" || value === null) break;
        value = (value as Record<string, unknown>)[part] as typeof value;
      }
      return typeof value === "string" ? value : key;
    },
    [locale],
  );

  return { t, locale, setLocale };
}
