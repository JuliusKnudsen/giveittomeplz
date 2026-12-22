import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PriceInfo } from "@/lib/domain";
import { isPriceStale, isSaneRefresh, PRICE_STALE_MS } from "@/lib/price-refresh";
import { MemoryRepository } from "@/lib/repository/memory";
import { MAX_REFRESH_PER_CALL, refreshStalePrices, resetRefreshState } from "./refresh";

const NOW = Date.parse("2026-12-22T12:00:00Z");
const info = (source: PriceInfo["source"], ageMs: number): PriceInfo => ({
  source,
  store: "shop.dk",
  sourceUrl: "https://shop.dk/p",
  checkedAt: new Date(NOW - ageMs).toISOString(),
});
const DAY = PRICE_STALE_MS;

describe("isPriceStale", () => {
  const base = { autoPrice: true, url: "https://shop.dk/p", price: 100 };

  it("is true only for automatic prices older than a day", () => {
    expect(isPriceStale({ ...base, priceInfo: info("link", DAY + 1000) }, NOW)).toBe(true);
    expect(isPriceStale({ ...base, priceInfo: info("ai", 3 * DAY) }, NOW)).toBe(true);
    expect(isPriceStale({ ...base, priceInfo: info("link", DAY - 60_000) }, NOW)).toBe(false);
  });

  it("never touches a price the owner typed, or a wish without a link or automatic mode", () => {
    expect(isPriceStale({ ...base, priceInfo: info("manual", 10 * DAY) }, NOW)).toBe(false);
    expect(isPriceStale({ ...base, priceInfo: info("search", 10 * DAY) }, NOW)).toBe(false);
    expect(isPriceStale({ ...base, autoPrice: false, priceInfo: info("link", 10 * DAY) }, NOW)).toBe(false);
    expect(isPriceStale({ ...base, url: null, priceInfo: info("link", 10 * DAY) }, NOW)).toBe(false);
    expect(isPriceStale({ ...base, priceInfo: null }, NOW)).toBe(false);
    expect(isPriceStale({ ...base, priceInfo: { ...info("link", 0), checkedAt: "garbage" } }, NOW)).toBe(false);
  });
});

describe("isSaneRefresh", () => {
  it("accepts ordinary price moves and rejects misreads", () => {
    expect(isSaneRefresh(599, 549)).toBe(true);
    expect(isSaneRefresh(599, 899)).toBe(true);
    expect(isSaneRefresh(599, 59)).toBe(false);
    expect(isSaneRefresh(599, 5990)).toBe(false);
    expect(isSaneRefresh(599, 0)).toBe(false);
    expect(isSaneRefresh(null, 100)).toBe(true);
  });
});

describe("refreshStalePrices", () => {
  let repository: MemoryRepository;
  let listId: string;

  const addAuto = async (title: string, price: number, source: PriceInfo["source"], ageMs: number, extra: object = {}) => {
    const wish = await repository.addWish(listId, {
      title,
      url: `https://shop.dk/${title}`,
      imageUrl: null,
      price,
      note: "",
      priority: "normal",
      autoPrice: true,
      priceInfo: info(source, ageMs),
      ...extra,
    } as never);
    return wish!;
  };
  const found = (price: number): { price: number; priceInfo: PriceInfo } => ({ price, priceInfo: { ...info("link", 0), checkedAt: new Date(NOW).toISOString() } });

  beforeEach(async () => {
    resetRefreshState();
    repository = new MemoryRepository();
    listId = (await repository.createList("owner", { title: "L", description: "", occasionDate: null, visibility: "unlisted" })).id;
  });

  it("updates stale automatic prices and leaves fresh and manual ones alone", async () => {
    const stale = await addAuto("stale", 599, "link", 2 * DAY);
    const fresh = await addAuto("fresh", 100, "link", 1000);
    const manual = await addAuto("manual", 300, "manual", 5 * DAY);
    const lookup = vi.fn(async () => found(549));

    expect(await refreshStalePrices(repository, listId, { lookup, now: NOW })).toBe(1);
    expect(lookup).toHaveBeenCalledTimes(1);
    const after = Object.fromEntries((await repository.listWishes(listId)).map((w) => [w.title, w]));
    expect(after.stale.price).toBe(549);
    expect(after.stale.priceInfo?.checkedAt).toBe(new Date(NOW).toISOString());
    expect(after.fresh.price).toBe(fresh.price);
    expect(after.manual.price).toBe(manual.price);
    expect(stale.price).toBe(599);
  });

  it("keeps the old price when the shop cannot be read, answers oddly, or throws", async () => {
    await addAuto("down", 599, "link", 2 * DAY);
    await addAuto("weird", 600, "link", 2 * DAY);
    await addAuto("boom", 700, "link", 2 * DAY);
    const lookup = vi.fn(async (url: string) => {
      if (url.endsWith("down")) return null;
      if (url.endsWith("weird")) return found(6); // a misread
      throw new Error("shop exploded");
    });
    expect(await refreshStalePrices(repository, listId, { lookup, now: NOW })).toBe(0);
    expect((await repository.listWishes(listId)).map((w) => w.price).sort()).toEqual([599, 600, 700]);
  });

  it("does not retry a wish again for a while, even after a failure", async () => {
    await addAuto("down", 599, "link", 2 * DAY);
    const lookup = vi.fn(async () => null);
    await refreshStalePrices(repository, listId, { lookup, now: NOW });
    await refreshStalePrices(repository, listId, { lookup, now: NOW + 60_000 });
    expect(lookup).toHaveBeenCalledTimes(1);
    await refreshStalePrices(repository, listId, { lookup, now: NOW + 7 * 3_600_000 });
    expect(lookup).toHaveBeenCalledTimes(2);
  });

  it("allows AI only for prices that were found by AI in the first place", async () => {
    await addAuto("fromLink", 599, "link", 2 * DAY);
    await addAuto("fromAi", 600, "ai", 2 * DAY);
    const calls: Record<string, boolean> = {};
    const lookup = vi.fn(async (url: string, allowAi: boolean) => {
      calls[url.split("/").pop()!] = allowAi;
      return null;
    });
    await refreshStalePrices(repository, listId, { lookup, now: NOW });
    expect(calls).toEqual({ fromLink: false, fromAi: true });
  });

  it("refreshes a busy list once for many simultaneous visitors, and caps the work per call", async () => {
    for (let i = 0; i < MAX_REFRESH_PER_CALL + 4; i++) await addAuto(`w${i}`, 100 + i, "link", 2 * DAY);
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const lookup = vi.fn(async () => {
      await gate;
      return found(120);
    });
    const runs = [1, 2, 3].map(() => refreshStalePrices(repository, listId, { lookup, now: NOW }));
    release();
    const results = await Promise.all(runs);
    expect(new Set(results).size).toBe(1);
    expect(lookup).toHaveBeenCalledTimes(MAX_REFRESH_PER_CALL);
  });

  it("does not overwrite a price the owner changed while the shop was being read", async () => {
    const wish = await addAuto("race", 599, "link", 2 * DAY);
    const lookup = vi.fn(async () => {
      await repository.updateWish(listId, wish.id, { price: 450, autoPrice: false });
      return found(549);
    });
    expect(await refreshStalePrices(repository, listId, { lookup, now: NOW })).toBe(0);
    expect((await repository.getWish(listId, wish.id))?.price).toBe(450);
  });
});
