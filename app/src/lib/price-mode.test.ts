import { describe, expect, it } from "vitest";
import type { PriceInfo } from "./domain";
import {
  formPriceSource,
  initialPriceMode,
  lookupTarget,
  mayApplyLookupPrice,
  modeAfterPriceInput,
  priceSourceKey,
  savedPriceChoice,
  savedPriceSource,
  shouldStartLookup,
} from "./price-mode";

const info = (source: PriceInfo["source"], store: string | null = "elgiganten.dk"): PriceInfo => ({
  source,
  store,
  sourceUrl: null,
  checkedAt: "2026-01-01T00:00:00.000Z",
});

describe("price mode", () => {
  it("starts automatic for new wishes and empty prices, and follows the saved flag otherwise", () => {
    expect(initialPriceMode(null)).toBe("auto");
    expect(initialPriceMode({ autoPrice: false, price: null })).toBe("auto");
    expect(initialPriceMode({ autoPrice: true, price: 100 })).toBe("auto");
    expect(initialPriceMode({ autoPrice: false, price: 100 })).toBe("manual");
  });

  it("treats a typed price as a veto and an emptied field as automatic again", () => {
    expect(modeAfterPriceInput("199")).toBe("manual");
    expect(modeAfterPriceInput("")).toBe("auto");
    expect(modeAfterPriceInput("  ")).toBe("auto");
  });

  it("only lets a lookup write a price in automatic mode", () => {
    expect(mayApplyLookupPrice("auto", 10)).toBe(true);
    expect(mayApplyLookupPrice("manual", 10)).toBe(false);
    expect(mayApplyLookupPrice("auto", null)).toBe(false);
  });
});

describe("lookupTarget", () => {
  it("accepts complete http(s) URLs", () => {
    expect(lookupTarget("  https://www.elgiganten.dk/p/1 ")).toBe("https://www.elgiganten.dk/p/1");
    expect(lookupTarget("http://shop.example.com")).toBe("http://shop.example.com");
  });

  it("rejects empty, half-typed and non-web values", () => {
    for (const value of ["", "  ", "elgiganten.dk", "https://", "https://shop", "https://shop.d", "ftp://a.dk/x", "https://a b.dk", "javascript:alert(1)"]) {
      expect(lookupTarget(value)).toBeNull();
    }
  });

  it("does not repeat a lookup for the same URL", () => {
    expect(shouldStartLookup("https://a.dk", null)).toBe(true);
    expect(shouldStartLookup("https://a.dk", "https://a.dk")).toBe(false);
    expect(shouldStartLookup(null, null)).toBe(false);
  });
});

describe("price source", () => {
  it("reads the saved source and counts a price without info as manual", () => {
    expect(savedPriceSource(null, info("link"))).toBeNull();
    expect(savedPriceSource(100, null)).toEqual({ kind: "manual", store: null });
    expect(savedPriceSource(100, info("manual", null))).toEqual({ kind: "manual", store: null });
    expect(savedPriceSource(100, info("link"))).toEqual({ kind: "link", store: "elgiganten.dk" });
    expect(savedPriceSource(100, info("ai"))).toEqual({ kind: "ai", store: "elgiganten.dk" });
  });

  it("tells a price picked from the comparison apart from a typed one", () => {
    const choice = { store: "Amazon.de", seenOn: "idealo.de", original: { amount: 159.5, currency: "EUR" } };
    expect(savedPriceSource(100, { ...info("manual", "Amazon.de"), seenOn: "idealo.de", original: choice.original })).toEqual({ kind: "chosen", ...choice });
    expect(formPriceSource("100", "manual", null, choice)).toEqual({ kind: "chosen", ...choice });
    expect(formPriceSource("100", "auto", null, choice)).toBeNull();
    expect(priceSourceKey({ kind: "chosen", ...choice })).toBe("lists.price.source.chosenSeenOn");
    expect(priceSourceKey({ kind: "chosen", store: "Proshop", seenOn: null })).toBe("lists.price.source.chosen");
    expect(savedPriceChoice(info("link"))).toBeNull();
  });

  it("shows the label that matches the form's current mode", () => {
    const auto = { kind: "link", store: "x.dk" } as const;
    expect(formPriceSource("", "auto", auto)).toBeNull();
    expect(formPriceSource("100", "manual", auto)).toEqual({ kind: "manual", store: null });
    expect(formPriceSource("100", "auto", auto)).toEqual(auto);
    expect(formPriceSource("100", "auto", null)).toBeNull();
  });

  it("picks a message key, with a fallback when the store is unknown", () => {
    expect(priceSourceKey({ kind: "manual", store: null })).toBe("lists.price.source.manual");
    expect(priceSourceKey({ kind: "link", store: "x.dk" })).toBe("lists.price.source.link");
    expect(priceSourceKey({ kind: "link", store: null })).toBe("lists.price.source.linkNoStore");
    expect(priceSourceKey({ kind: "ai", store: "x.dk" })).toBe("lists.price.source.ai");
    expect(priceSourceKey({ kind: "ai", store: null })).toBe("lists.price.source.aiNoStore");
  });
});
