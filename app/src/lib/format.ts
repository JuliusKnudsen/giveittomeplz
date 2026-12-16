export const formatPrice = (value: number) =>
  new Intl.NumberFormat("da-DK", { style: "currency", currency: "DKK", maximumFractionDigits: 2 }).format(value);

/** Whole-krone amounts for summaries, e.g. "1.234 kr." or "12 EUR". */
export function formatMoney(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat("da-DK", { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
  } catch {
    return `${Math.round(value)} ${currency}`;
  }
}

export const formatDate = (value: string) =>
  new Date(`${value}T00:00:00`).toLocaleDateString("da-DK", { day: "numeric", month: "long", year: "numeric" });
