import { describe, expect, it } from "vitest";
import { bestSaving, compareKey, isAmazonDe, savingVersus, shouldCompare, suspiciouslyLow } from "./price-compare";

describe("price comparison helpers", () => {
  it("measures savings in whole kroner and ignores non-savings", () => {
    expect(savingVersus(599, 560)).toBe(39);
    expect(savingVersus(599, 599)).toBeNull();
    expect(savingVersus(599, 599.4)).toBeNull();
    expect(savingVersus(599, 700)).toBeNull();
    expect(savingVersus(null, 100)).toBeNull();
    expect(savingVersus(0, 100)).toBeNull();
  });

  it("finds the biggest saving", () => {
    const offers = [
      { store: "A", price: 580, url: null },
      { store: "Amazon.de", price: 540, url: "https://www.amazon.de/dp/X" },
      { store: "C", price: 700, url: null },
    ];
    expect(bestSaving(offers, 599)?.offer.store).toBe("Amazon.de");
    expect(bestSaving(offers, 100)).toBeNull();
  });

  it("never headlines a suspiciously low offer as a saving", () => {
    expect(suspiciouslyLow(599, 433)).toBe(true);
    expect(suspiciouslyLow(599, 540)).toBe(false);
    expect(suspiciouslyLow(599, 589)).toBe(false);
    expect(suspiciouslyLow(null, 1)).toBe(false);
    const offers = [
      { store: "Elgiganten", price: 433, url: null },
      { store: "Amazon.de", price: 589, url: null },
    ];
    expect(bestSaving(offers, 599)?.offer.store).toBe("Amazon.de");
    expect(bestSaving([offers[0]], 599)).toBeNull();
  });

  it("recognises amazon.de by shop name or link, not look-alikes", () => {
    expect(isAmazonDe({ store: "Amazon.de", price: 1, url: null })).toBe(true);
    expect(isAmazonDe({ store: "Shop", price: 1, url: "https://www.amazon.de/dp/X" })).toBe(true);
    expect(isAmazonDe({ store: "Shop", price: 1, url: "https://amazon.de.evil.com/x" })).toBe(false);
    expect(isAmazonDe({ store: "Amazon.com", price: 1, url: "https://www.amazon.com/x" })).toBe(false);
  });

  it("offers one search per product and link, and only when there is a name", () => {
    const key = compareKey("  GTA 6  PS5 ", "https://shop.dk/p");
    expect(key).toBe("gta 6 ps5|https://shop.dk/p");
    expect(compareKey("GTA 6", null)).toBe("gta 6|");
    expect(compareKey("ab", "https://shop.dk/p")).toBeNull();
    expect(shouldCompare(key, null)).toBe(true);
    expect(shouldCompare(key, key)).toBe(false);
    expect(shouldCompare(null, null)).toBe(false);
  });
});
