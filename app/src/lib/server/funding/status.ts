import type { TipsByMonth } from "../../domain";
import type { MonthlyCosts } from "./costs";

export interface FundingMonth {
  month: string;
  /** Cost of running the site that month, or null when we have no cost data. */
  cost: number | null;
  /** Tips received that month (DKK). */
  tips: number;
}

export interface FundingStatus {
  /** Rolling window, oldest month first. */
  months: FundingMonth[];
  totalCost: number | null;
  totalTips: number;
  costCurrency: string;
  /** True when costs and tips are in the same currency and can be compared. */
  comparable: boolean;
  /** "billing" is real Google Cloud billing data; "demo" is made-up data for local previews; "unavailable" shows nothing. */
  source: "billing" | "demo" | "unavailable";
  updatedAt: string;
}

export const WINDOW_MONTHS = 12;
export const TIPS_CURRENCY = "DKK";

const pad = (n: number) => String(n).padStart(2, "0");

/** The last `count` calendar months ending at `now`, oldest first, as "YYYY-MM". */
export function monthWindow(now: Date, count = WINDOW_MONTHS): string[] {
  const months: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    months.push(`${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}`);
  }
  return months;
}

const round = (value: number) => Math.round(value * 100) / 100;

export function buildFunding(costs: MonthlyCosts | null, tips: TipsByMonth, now: Date, source: FundingStatus["source"]): FundingStatus {
  const window = monthWindow(now);
  const months = window.map<FundingMonth>((month) => ({
    month,
    cost: costs ? round(costs.byMonth[month] ?? 0) : null,
    tips: round(tips[month] ?? 0),
  }));

  const totalTips = round(months.reduce((sum, m) => sum + m.tips, 0));
  const totalCost = costs ? round(months.reduce((sum, m) => sum + (m.cost ?? 0), 0)) : null;
  const costCurrency = costs?.currency ?? TIPS_CURRENCY;

  return {
    months,
    totalCost,
    totalTips,
    costCurrency,
    comparable: costCurrency === TIPS_CURRENCY,
    source,
    updatedAt: now.toISOString(),
  };
}

/** Made-up numbers so the bar can be previewed locally. Never used in production. */
export function demoCosts(now: Date): MonthlyCosts {
  const byMonth: Record<string, number> = {};
  monthWindow(now).forEach((month, index) => {
    byMonth[month] = 38 + ((index * 17) % 45);
  });
  return { currency: TIPS_CURRENCY, byMonth };
}
