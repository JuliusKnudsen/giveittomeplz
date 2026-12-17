import { formatMoney } from "@/lib/format";
import { DEFAULT_LOCALE, intlLocale, type Locale } from "@/lib/i18n/config";
import type { Translator } from "@/lib/i18n/translate";

/** Plain data shape of GET /api/funding, shared with client components (no server imports). */
export interface FundingView {
  months: { month: string; cost: number | null; tips: number }[];
  totalCost: number | null;
  totalTips: number;
  costCurrency: string;
  comparable: boolean;
  source: "billing" | "demo" | "unavailable";
  updatedAt: string;
}

export interface FundingSummary {
  kind: "hidden" | "uncomparable" | "free" | "covered" | "short";
  percent: number;
  /** Amount still missing (short) or left over (covered). */
  difference: number;
}

/** Short month label such as "dec. 2026" / "Dec 2026" for a "YYYY-MM" key. */
export const formatMonth = (month: string, locale: Locale = DEFAULT_LOCALE) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString(intlLocale(locale), { month: "short", year: "numeric", timeZone: "UTC" });

/** The status text next to the progress bar, in the translator's language. */
export function fundingStatusText(summary: FundingSummary, { t, locale }: Pick<Translator, "t" | "locale">): string {
  const amount = formatMoney(summary.difference, "DKK", locale);
  switch (summary.kind) {
    case "covered":
      return summary.difference > 0 ? t("support.bar.coveredSurplus", { amount }) : t("support.bar.covered");
    case "short":
      return t("support.bar.short", { amount });
    case "free":
      return t("support.bar.free");
    default:
      return "";
  }
}

/** Decides what the top bar says. Pure, so the rules are tested. */
export function summarizeFunding(funding: FundingView | null): FundingSummary {
  if (!funding || funding.source === "unavailable" || funding.totalCost === null) {
    return { kind: "hidden", percent: 0, difference: 0 };
  }
  if (!funding.comparable) return { kind: "uncomparable", percent: 0, difference: 0 };
  if (funding.totalCost <= 0) return { kind: "free", percent: 100, difference: funding.totalTips };

  const percent = Math.min(100, Math.round((funding.totalTips / funding.totalCost) * 100));
  const difference = Math.round((funding.totalTips - funding.totalCost) * 100) / 100;
  return difference >= 0 ? { kind: "covered", percent, difference } : { kind: "short", percent, difference: -difference };
}
