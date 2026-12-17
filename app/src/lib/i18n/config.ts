export const LOCALES = ["da", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "da";
export const LOCALE_COOKIE = "locale";

export const isLocale = (value: unknown): value is Locale => LOCALES.includes(value as Locale);

/** BCP 47 tags for Intl formatting. */
export const intlLocale = (locale: Locale): string => (locale === "da" ? "da-DK" : "en-GB");

/**
 * Picks the language: an explicit choice (cookie) wins, otherwise the browser's first language.
 * Missing information falls back to Danish, the site's main language.
 */
export function resolveLocale(cookieValue: string | undefined | null, acceptLanguage: string | undefined | null): Locale {
  if (isLocale(cookieValue)) return cookieValue;
  const first = acceptLanguage?.split(",")[0]?.trim().toLowerCase();
  if (!first) return DEFAULT_LOCALE;
  return first.startsWith("da") ? "da" : "en";
}

/** Remembers an explicit language choice for a year. Browser only. */
export function saveLocaleChoice(locale: Locale): void {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
}

export function readCookie(cookieHeader: string | null | undefined, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return undefined;
}
