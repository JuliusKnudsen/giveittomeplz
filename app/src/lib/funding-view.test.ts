import { describe, expect, it } from "vitest";
import { createTranslator } from "@/lib/i18n/translate";
import { formatMonth, fundingStatusText, summarizeFunding, type FundingView } from "./funding-view";

const view = (overrides: Partial<FundingView>): FundingView => ({
  months: [],
  totalCost: 100,
  totalTips: 0,
  costCurrency: "DKK",
  comparable: true,
  source: "billing",
  updatedAt: "",
  ...overrides,
});

describe("summarizeFunding", () => {
  it("hides the bar when there is no real cost data", () => {
    expect(summarizeFunding(null).kind).toBe("hidden");
    expect(summarizeFunding(view({ source: "unavailable", totalCost: null })).kind).toBe("hidden");
    expect(summarizeFunding(view({ totalCost: null })).kind).toBe("hidden");
  });

  it("shows how much is still missing", () => {
    expect(summarizeFunding(view({ totalCost: 200, totalTips: 50 }))).toEqual({ kind: "short", percent: 25, difference: 150 });
  });

  it("shows covered costs, with any surplus", () => {
    expect(summarizeFunding(view({ totalCost: 100, totalTips: 100 }))).toEqual({ kind: "covered", percent: 100, difference: 0 });
    expect(summarizeFunding(view({ totalCost: 100, totalTips: 340 }))).toEqual({ kind: "covered", percent: 100, difference: 240 });
  });

  it("never shows more than 100 percent, and rounds sensibly", () => {
    expect(summarizeFunding(view({ totalCost: 3, totalTips: 1 })).percent).toBe(33);
    expect(summarizeFunding(view({ totalCost: 3, totalTips: 999 })).percent).toBe(100);
  });

  it("handles a free month and different currencies", () => {
    expect(summarizeFunding(view({ totalCost: 0, totalTips: 20 })).kind).toBe("free");
    expect(summarizeFunding(view({ costCurrency: "EUR", comparable: false })).kind).toBe("uncomparable");
  });
});

describe("localised funding text", () => {
  const status = (locale: "da" | "en", overrides: Partial<FundingView>) =>
    fundingStatusText(summarizeFunding(view(overrides)), createTranslator(locale));

  it("words the status in the chosen language", () => {
    expect(status("da", { totalCost: 200, totalTips: 50 })).toMatch(/^Mangler 150/);
    expect(status("en", { totalCost: 200, totalTips: 50 })).toMatch(/150.*to go$/);
    expect(status("da", { totalCost: 100, totalTips: 100 })).toBe("Driften er dækket ✓");
    expect(status("en", { totalCost: 100, totalTips: 340 })).toContain("extra");
    expect(status("en", { totalCost: 0, totalTips: 0 })).toContain("for free");
    expect(status("en", { comparable: false })).toBe("");
  });

  it("formats months for the locale", () => {
    expect(formatMonth("2026-12", "da")).toContain("dec");
    expect(formatMonth("2026-03", "en")).toBe("Mar 2026");
  });
});
