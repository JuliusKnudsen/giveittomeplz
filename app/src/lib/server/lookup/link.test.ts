import { describe, expect, it, vi } from "vitest";
import { UnsafeUrlError, type resolveRedirect } from "../net/safe-fetch";
import { linkPriceUpdate, lookupLink, storableUrl } from "./link";

const PRODUCT = "https://www.amazon.de/dp/B0CZXM4HD8";
const resolver = (target: string | null) => vi.fn(async () => target) as unknown as typeof resolveRedirect;

describe("Amazon links", () => {
  it("are never fetched, and never get an automatic price", async () => {
    const fetchText = vi.fn();
    const readPrice = vi.fn();
    const found = await lookupLink("https://www.amazon.de/LEGO-Hus/dp/B0CZXM4HD8/ref=x?th=1", fetchText, readPrice);
    expect(found).toMatchObject({ title: "LEGO Hus", price: null, unreadable: true, store: "amazon.de", finalUrl: PRODUCT });
    expect(await linkPriceUpdate(PRODUCT, fetchText, readPrice)).toBeNull();
    expect(fetchText).not.toHaveBeenCalled();
    expect(readPrice).not.toHaveBeenCalled();
  });

  it("from the app's share button become the product link", async () => {
    const short = "https://amzn.eu/d/abc123";
    expect(await storableUrl(short, resolver(`${PRODUCT}?ref_=share&social=1`))).toBe(PRODUCT);
    expect(await storableUrl(short, resolver(null))).toBe(short);
    expect(await storableUrl(short, resolver("https://evil.com/dp/B0CZXM4HD8"))).toBe(short);
    const other = resolver(null);
    expect(await storableUrl("https://shop.dk/p?utm=1", other)).toBe("https://shop.dk/p?utm=1");
    expect(other).not.toHaveBeenCalled();
  });

  it("still refuse unsafe addresses", async () => {
    await expect(lookupLink("https://user:pw@www.amazon.de/dp/B0CZXM4HD8")).rejects.toBeInstanceOf(UnsafeUrlError);
  });
});
