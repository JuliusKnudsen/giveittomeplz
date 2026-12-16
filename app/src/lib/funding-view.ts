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
