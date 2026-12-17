import { DEFAULT_LOCALE, intlLocale, type Locale } from "@/lib/i18n/config";

export const formatPrice = (value: number, locale: Locale = DEFAULT_LOCALE) =>
  new Intl.NumberFormat(intlLocale(locale), { style: "currency", currency: "DKK", maximumFractionDigits: 2 }).format(value);

/** Whole-krone amounts for summaries, e.g. "1.234 kr." or "12 EUR". */
export function formatMoney(value: number, currency: string, locale: Locale = DEFAULT_LOCALE): string {
  try {
    return new Intl.NumberFormat(intlLocale(locale), { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
  } catch {
    return `${Math.round(value)} ${currency}`;
  }
}

export const formatDate = (value: string, locale: Locale = DEFAULT_LOCALE) =>
  new Date(`${value}T00:00:00`).toLocaleDateString(intlLocale(locale), { day: "numeric", month: "long", year: "numeric" });
