import { describe, expect, it } from "vitest";
import { decodeEntities, extractLinkInfo, parsePrice } from "./extract";

describe("parsePrice", () => {
  it.each([
    ["1299", 1299],
    ["1299.00", 1299],
    ["1299,50", 1299.5],
    ["1.299,00", 1299],
    ["1,299.00", 1299],
    ["1 299,50", 1299.5],
    ["kr. 2.499,-", 2499],
    ["1,299", 1299],
    [499, 499],
  ])("parses %j as %d", (raw, expected) => {
    expect(parsePrice(raw)).toBe(expected);
  });

  it.each(["", "gratis", "abc", null, undefined, -5, Number.NaN, "99999999999"])("rejects %j", (raw) => {
    expect(parsePrice(raw as string)).toBeNull();
  });
});

describe("decodeEntities", () => {
  it("decodes named and numeric entities, leaving unknown ones alone", () => {
    expect(decodeEntities("Tom &amp; Jerry &#39;s &#x26; &quot;x&quot; &foo;")).toBe(`Tom & Jerry 's & "x" &foo;`);
  });
});

const page = (head: string) => `<!doctype html><html><head>${head}</head><body></body></html>`;

describe("extractLinkInfo", () => {
  it("reads a product from JSON-LD", () => {
    const html = page(`
      <title>Fallback title</title>
      <script type="application/ld+json">
      {"@context":"https://schema.org","@type":"Product","name":"Sony WH-1000XM5","image":["/img/xm5.jpg"],
       "offers":{"@type":"Offer","price":"2199.00","priceCurrency":"DKK"}}
      </script>`);
    expect(extractLinkInfo(html, "https://shop.example.dk/p/xm5")).toEqual({
      title: "Sony WH-1000XM5",
      imageUrl: "https://shop.example.dk/img/xm5.jpg",
      price: 2199,
      currency: "DKK",
    });
  });

  it("prefers Open Graph title and image, and finds products inside @graph", () => {
    const html = page(`
      <meta property="og:title" content="Sony &amp; Co. headphones">
      <meta content="https://cdn.example.dk/og.png" property="og:image">
      <script type="application/ld+json">
      {"@graph":[{"@type":"WebSite","name":"Shop"},{"@type":["Product","Thing"],"name":"X","offers":[
        {"@type":"Offer","price":2500,"priceCurrency":"DKK"},{"@type":"Offer","price":"2199,50","priceCurrency":"DKK"}]}]}
      </script>`);
    const info = extractLinkInfo(html, "https://shop.example.dk/");
    expect(info.title).toBe("Sony & Co. headphones");
    expect(info.imageUrl).toBe("https://cdn.example.dk/og.png");
    expect(info.price).toBe(2199.5); // the lowest of the offers
  });

  it("uses AggregateOffer lowPrice", () => {
    const html = page(`<script type="application/ld+json">
      {"@type":"Product","name":"Y","offers":{"@type":"AggregateOffer","lowPrice":"99","highPrice":"199","priceCurrency":"DKK"}}
    </script>`);
    expect(extractLinkInfo(html, "https://x.example.com/").price).toBe(99);
  });

  describe("VAT (moms)", () => {
    const price = (head: string) => extractLinkInfo(page(head), "https://shop.example.dk/p").price;

    it("ignores a price the page marks as excluding VAT", () => {
      expect(
        price(`<script type="application/ld+json">{"@type":"Product","name":"G","offers":{"@type":"Offer","priceCurrency":"DKK","priceSpecification":[
          {"@type":"PriceSpecification","price":479.2,"valueAddedTaxIncluded":false},
          {"@type":"PriceSpecification","price":599,"valueAddedTaxIncluded":true}]}}</script>`),
      ).toBe(599);
      expect(
        price(`<script type="application/ld+json">{"@type":"Product","name":"G","offers":{"@type":"Offer","price":"479.2","priceCurrency":"DKK","valueAddedTaxIncluded":"false"}}</script>
          <meta property="product:price:amount" content="599"><meta property="product:price:currency" content="DKK">`),
      ).toBe(599);
    });

    it("ignores pre-tax meta tags and separately named ex-VAT properties", () => {
      expect(
        price(`<meta property="product:pretax_price:amount" content="479.20"><meta property="product:price:amount" content="599.00"><meta property="product:price:currency" content="DKK">`),
      ).toBe(599);
      expect(price(`<script type="application/ld+json">{"@type":"Product","name":"G","offers":{"@type":"Offer","price":599,"priceExclVat":479.2,"priceCurrency":"DKK"}}</script>`)).toBe(599);
    });

    it("drops an unlabelled amount that is exactly the other one without 25% VAT (599 vs 479.2)", () => {
      expect(
        price(`<script type="application/ld+json">{"@type":"Product","name":"G","offers":[{"@type":"Offer","price":479.2,"priceCurrency":"DKK"},{"@type":"Offer","price":599,"priceCurrency":"DKK"}]}</script>`),
      ).toBe(599);
      expect(price(`<meta property="og:price:amount" content="479,2"><meta property="product:price:amount" content="599"><meta property="product:price:currency" content="DKK">`)).toBe(599);
    });

    it("still takes the lowest of genuinely different offers", () => {
      expect(
        price(`<script type="application/ld+json">{"@type":"Product","name":"G","offers":[{"@type":"Offer","price":500,"priceCurrency":"DKK"},{"@type":"Offer","price":599,"priceCurrency":"DKK"}]}</script>`),
      ).toBe(500);
    });

    it("shows nothing for a lone price flagged ex-VAT, rather than a wrong one", () => {
      expect(price(`<script type="application/ld+json">{"@type":"Product","name":"G","offers":{"@type":"Offer","price":479.2,"priceCurrency":"DKK","valueAddedTaxIncluded":false}}</script>`)).toBeNull();
    });
  });

  it("falls back to product meta tags", () => {
    const html = page(`
      <meta property="product:price:amount" content="1.299,00">
      <meta property="product:price:currency" content="DKK">`);
    expect(extractLinkInfo(html, "https://x.example.com/")).toMatchObject({ price: 1299, currency: "DKK" });
  });

  it("does not convert other currencies, and reports them", () => {
    const html = page(`<script type="application/ld+json">
      {"@type":"Product","name":"Z","offers":{"price":"49.99","priceCurrency":"EUR"}}</script>`);
    expect(extractLinkInfo(html, "https://x.example.com/")).toMatchObject({ price: null, currency: "EUR" });
  });

  it("assumes DKK for .dk shops that omit the currency, but not elsewhere", () => {
    const html = page(`<script type="application/ld+json">{"@type":"Product","offers":{"price":"500"}}</script>`);
    expect(extractLinkInfo(html, "https://shop.dk/p").price).toBe(500);
    expect(extractLinkInfo(html, "https://shop.com/p").price).toBeNull();
  });

  it("survives broken JSON-LD and pages with nothing useful", () => {
    expect(extractLinkInfo(page(`<script type="application/ld+json">{oops</script>`), "https://x.dk/")).toEqual({
      title: null,
      imageUrl: null,
      price: null,
      currency: null,
    });
  });

  it("ignores non-http image URLs and clips long titles", () => {
    const html = page(`<meta property="og:image" content="javascript:alert(1)"><meta property="og:title" content="${"a".repeat(400)}">`);
    const info = extractLinkInfo(html, "https://x.dk/");
    expect(info.imageUrl).toBeNull();
    expect(info.title).toHaveLength(150);
  });
});
