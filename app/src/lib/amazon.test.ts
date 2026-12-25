import { describe, expect, it } from "vitest";
import { amazonProductId, amazonStore, amazonTitle, cleanProductUrl, isAmazonLink, isAmazonShortLink } from "./amazon";

const CLEAN = "https://www.amazon.de/dp/B0CZXM4HD8";

describe("Amazon links", () => {
  it.each([
    "https://www.amazon.de/-/da/gp/product/B0CZXM4HD8/ref=ox_sc_act_title_1?smid=A3JWKAKR8XB7XF&th=1",
    "https://www.amazon.de/dp/B0CZXM4HD8",
    "https://amazon.de/dp/b0czxm4hd8?tag=x",
    "https://www.amazon.de/-/en/Some-Product-Name/dp/B0CZXM4HD8/ref=sr_1_1?keywords=x",
    "https://m.amazon.de/gp/aw/d/B0CZXM4HD8/",
    " http://www.amazon.de/gp/product/B0CZXM4HD8 ",
  ])("cleans %s", (url) => {
    expect(cleanProductUrl(url)).toBe(CLEAN);
    expect(amazonProductId(url)).toBe("B0CZXM4HD8");
  });

  it("keeps the storefront", () => {
    expect(cleanProductUrl("https://www.amazon.co.uk/Thing/dp/B0CZXM4HD8?th=1")).toBe("https://www.amazon.co.uk/dp/B0CZXM4HD8");
    expect(amazonStore("https://www.amazon.com.be/dp/B0CZXM4HD8")).toBe("amazon.com.be");
  });

  it("leaves everything else alone, including look-alikes and Amazon pages that are not a product", () => {
    for (const url of [
      "https://www.elgiganten.dk/product/123?x=1",
      "https://amazon.de.evil.com/dp/B0CZXM4HD8",
      "https://notamazon.de/dp/B0CZXM4HD8",
      "https://www.amazon.de/s?k=lego",
      "https://www.amazon.de/dp/TOOLONG12345",
      "not a url",
    ]) {
      expect(cleanProductUrl(url)).toBe(url);
      expect(amazonProductId(url)).toBeNull();
    }
    expect(isAmazonLink("https://amazon.de.evil.com/dp/B0CZXM4HD8")).toBe(false);
    expect(isAmazonLink("https://www.amazon.de/s?k=lego")).toBe(true);
  });

  it("recognises the share links of the Amazon app", () => {
    expect(isAmazonShortLink("https://amzn.eu/d/abc123")).toBe(true);
    expect(isAmazonShortLink("https://amzn.eu.evil.com/d/abc123")).toBe(false);
  });

  it("reads the product name only when the link carries one", () => {
    expect(amazonTitle("https://www.amazon.de/-/da/LEGO-Bl%C3%A5-Hus_42/dp/B0CZXM4HD8")).toBe("LEGO Blå Hus 42");
    expect(amazonTitle("https://www.amazon.de/Sony-WH-1000XM5/dp/B0CZXM4HD8/ref=x")).toBe("Sony WH 1000XM5");
    expect(amazonTitle(CLEAN)).toBeNull();
    expect(amazonTitle("https://www.amazon.de/-/da/dp/B0CZXM4HD8")).toBeNull();
    expect(amazonTitle("https://www.amazon.de/%E0%A4%A/dp/B0CZXM4HD8")).toBeNull();
    expect(amazonTitle("https://shop.dk/Sony/dp/B0CZXM4HD8")).toBeNull();
  });
});
