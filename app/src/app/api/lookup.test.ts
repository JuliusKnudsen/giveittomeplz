import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  linkPriceUpdate: vi.fn(),
  findCheapest: vi.fn(),
  siteCheckForUrl: vi.fn(),
  checkSite: vi.fn(),
  resolveRedirect: vi.fn(),
}));

vi.mock("@/lib/server/net/safe-fetch", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/server/net/safe-fetch")>()),
  resolveRedirect: mocks.resolveRedirect,
}));

vi.mock("@/lib/server/trust", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/server/trust")>()),
  siteCheckForUrl: mocks.siteCheckForUrl,
  checkSite: mocks.checkSite,
}));

vi.mock("@/lib/server/lookup/link", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/server/lookup/link")>()),
  linkPriceUpdate: mocks.linkPriceUpdate,
}));
vi.mock("@/lib/server/lookup/cheapest", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/server/lookup/cheapest")>()),
  findCheapest: mocks.findCheapest,
}));

import * as capabilitiesRoute from "@/app/api/lookup/capabilities/route";
import * as cheapestRoute from "@/app/api/lookup/cheapest/route";
import * as linkRoute from "@/app/api/lookup/link/route";
import * as offerLinkRoute from "@/app/api/lookup/offer-link/route";
import * as siteCheckRoute from "@/app/api/lookup/site-check/route";
import * as listsRoute from "@/app/api/lists/route";
import * as priceRoute from "@/app/api/lists/[id]/wishes/[wishId]/price/route";
import * as wishRoute from "@/app/api/lists/[id]/wishes/[wishId]/route";
import * as wishesRoute from "@/app/api/lists/[id]/wishes/route";
import { setRepository } from "@/lib/repository";
import { MemoryRepository } from "@/lib/repository/memory";
import { CheapestFailedError } from "@/lib/server/lookup/cheapest";
import { UnsafeUrlError } from "@/lib/server/net/safe-fetch";
import { resetRateLimits } from "@/lib/server/rate-limit";

process.env.AUTH_MODE = "dev";
const alice = { authorization: "Bearer dev:alice" };
const bob = { authorization: "Bearer dev:bob" };

const req = (method: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api", {
    method,
    headers: { "content-type": "application/json", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const ctx = <T extends Record<string, string>>(params: T) => ({ params: Promise.resolve(params) });

const linkFound = {
  price: 2199,
  priceInfo: { source: "link" as const, store: "elgiganten.dk", sourceUrl: "https://www.elgiganten.dk/p", checkedAt: "2026-12-16T10:00:00.000Z" },
};

async function newList() {
  const response = await listsRoute.POST(req("POST", { title: "L" }, alice));
  return (await response.json()).list.id as string;
}

beforeEach(() => {
  setRepository(new MemoryRepository());
  resetRateLimits();
  mocks.linkPriceUpdate.mockReset();
  mocks.findCheapest.mockReset();
  mocks.siteCheckForUrl.mockReset().mockResolvedValue(null);
  mocks.checkSite.mockReset();
  mocks.resolveRedirect.mockReset();
  delete process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_DAILY_LIMIT;
});

describe("POST /api/lookup/link", () => {
  it("requires sign-in", async () => {
    expect((await linkRoute.POST(req("POST", { url: "https://shop.dk" }))).status).toBe(401);
  });

  it.each(["http://169.254.169.254/latest/meta-data/", "http://localhost:3000/", "file:///etc/passwd", "http://10.0.0.1/", "not a url"])(
    "refuses internal or invalid address %s without making a request",
    async (url) => {
      const response = await linkRoute.POST(req("POST", { url }, alice));
      expect(response.status).toBe(400);
      expect((await response.json()).error.code).toBe("unsafe_url");
    },
  );

  it("answers for Amazon from the link alone, without opening the page", async () => {
    const url = "https://www.amazon.de/-/da/gp/product/B0CZXM4HD8/ref=ox_sc_act_title_1?smid=A3JWKAKR8XB7XF&th=1";
    const response = await linkRoute.POST(req("POST", { url }, alice));
    expect(response.status).toBe(200);
    expect((await response.json()).info).toEqual({
      title: null, imageUrl: null, price: null, priceSource: null, currency: null, store: "amazon.de", unreadable: true, url: null,
    });
  });

  it("validates the body and rate limits per user", async () => {
    expect((await linkRoute.POST(req("POST", {}, alice))).status).toBe(400);
    const statuses: number[] = [];
    for (let i = 0; i < 22; i++) statuses.push((await linkRoute.POST(req("POST", { url: "http://localhost/" }, alice))).status);
    expect(statuses.at(-1)).toBe(429);
    expect((await linkRoute.POST(req("POST", { url: "http://localhost/" }, bob))).status).toBe(400);
  });
});

describe("POST /api/lookup/cheapest", () => {
  const body = { title: "Sony XM5", url: "https://shop.dk/p", confirmAdult: true };

  it("requires sign-in and reports when it is not configured", async () => {
    expect((await cheapestRoute.POST(req("POST", body))).status).toBe(401);
    expect((await cheapestRoute.POST(req("POST", body, alice))).status).toBe(501);
    expect((await (await capabilitiesRoute.GET()).json()).cheapest).toBe(false);
  });

  it("requires the adult confirmation and a title", async () => {
    process.env.GEMINI_API_KEY = "k";
    expect((await (await capabilitiesRoute.GET()).json()).cheapest).toBe(true);
    expect((await cheapestRoute.POST(req("POST", { ...body, confirmAdult: false }, alice))).status).toBe(400);
    expect((await cheapestRoute.POST(req("POST", { title: "x" }, alice))).status).toBe(400);
    expect((await cheapestRoute.POST(req("POST", { ...body, title: "" }, alice))).status).toBe(400);
    expect(mocks.findCheapest).not.toHaveBeenCalled();
  });

  it("returns offers uncached, passing only title and link to the model", async () => {
    process.env.GEMINI_API_KEY = "k";
    mocks.findCheapest.mockResolvedValue({ offers: [{ store: "Power", price: 1999, url: null }], searchSuggestionsHtml: "<b>s</b>", sources: [] });
    const response = await cheapestRoute.POST(req("POST", body, alice));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect((await response.json()).offers[0].store).toBe("Power");
    expect(mocks.findCheapest).toHaveBeenCalledWith({ title: "Sony XM5", productUrl: "https://shop.dk/p" });
  });

  it("maps upstream failures to a friendly 502", async () => {
    process.env.GEMINI_API_KEY = "k";
    mocks.findCheapest.mockRejectedValue(new CheapestFailedError("boom"));
    const response = await cheapestRoute.POST(req("POST", body, alice));
    expect(response.status).toBe(502);
    expect(JSON.stringify(await response.json())).not.toContain("boom");
  });

  it("limits each user per hour and the whole site per day", async () => {
    process.env.GEMINI_API_KEY = "k";
    mocks.findCheapest.mockResolvedValue({ offers: [], searchSuggestionsHtml: null, sources: [] });
    const statuses: number[] = [];
    for (let i = 0; i < 41; i++) statuses.push((await cheapestRoute.POST(req("POST", body, alice))).status);
    expect(statuses.slice(0, 40).every((s) => s === 200)).toBe(true);
    expect(statuses[40]).toBe(429);

    resetRateLimits();
    process.env.GEMINI_DAILY_LIMIT = "2";
    expect((await cheapestRoute.POST(req("POST", body, alice))).status).toBe(200);
    expect((await cheapestRoute.POST(req("POST", body, bob))).status).toBe(200);
    const capped = await cheapestRoute.POST(req("POST", body, { authorization: "Bearer dev:carol" }));
    expect(capped.status).toBe(429);
    expect((await capped.json()).error.code).toBe("daily_limit");
  });
});

describe("POST /api/lookup/offer-link", () => {
  const google = "https://vertexaisearch.cloud.google.com/grounding-api-redirect/abc";

  it("requires sign-in and reads only Google's redirect", async () => {
    expect((await offerLinkRoute.POST(req("POST", { url: google }))).status).toBe(401);
    mocks.resolveRedirect.mockResolvedValue("https://www.proshop.dk/p/1");
    const response = await offerLinkRoute.POST(req("POST", { url: google }, alice));
    expect(await response.json()).toEqual({ url: "https://www.proshop.dk/p/1" });
    expect(response.headers.get("cache-control")).toBe("no-store");

    mocks.resolveRedirect.mockClear();
    expect(await (await offerLinkRoute.POST(req("POST", { url: "http://169.254.169.254/" }, alice))).json()).toEqual({ url: null });
    expect(mocks.resolveRedirect).not.toHaveBeenCalled();
  });

  it("answers null when the redirect cannot be read", async () => {
    mocks.resolveRedirect.mockRejectedValue(new Error("down"));
    expect(await (await offerLinkRoute.POST(req("POST", { url: google }, alice))).json()).toEqual({ url: null });
  });
});

describe("a price picked from the comparison", () => {
  const priceChoice = { store: "Amazon.de", seenOn: "idealo.de", original: { amount: 159.5, currency: "EUR" } };

  it("is the owner's own price, labelled with its origin, and moves the shop check with the link", async () => {
    const listId = await newList();
    const created = await wishesRoute.POST(req("POST", { title: "W", url: "https://a.dk/p", price: 1500 }, alice), ctx({ id: listId }));
    const { wish } = await created.json();
    const c = ctx({ id: listId, wishId: wish.id });
    mocks.siteCheckForUrl.mockResolvedValue({ ...check, host: "b.dk" });

    const moved = await (await wishRoute.PATCH(req("PATCH", { url: "https://b.dk/p", price: 1190, autoPrice: false, priceChoice }, alice), c)).json();
    expect(moved.wish).toMatchObject({ url: "https://b.dk/p", price: 1190, siteCheck: { host: "b.dk" }, priceInfo: { source: "manual", ...priceChoice } });
    expect(moved.wish).not.toHaveProperty("priceChoice");
    expect(mocks.linkPriceUpdate).not.toHaveBeenCalled();

    // An unrelated edit keeps the label; typing another price drops it.
    const note = await (await wishRoute.PATCH(req("PATCH", { note: "n", price: 1190 }, alice), c)).json();
    expect(note.wish.priceInfo.store).toBe("Amazon.de");
    const typed = await (await wishRoute.PATCH(req("PATCH", { price: 1000, priceChoice: null }, alice), c)).json();
    expect(typed.wish.priceInfo).toMatchObject({ source: "manual", store: null });
  });

  it("is labelled on a new wish too, and rejects malformed input", async () => {
    const listId = await newList();
    const post = (body: object) => wishesRoute.POST(req("POST", { title: "W", price: 1190, ...body }, alice), ctx({ id: listId }));
    expect((await (await post({ priceChoice })).json()).wish.priceInfo).toMatchObject({ source: "manual", ...priceChoice });
    expect((await post({ priceChoice: { store: "" } })).status).toBe(400);
    expect((await post({ priceChoice: { store: "A", seenOn: "<b>" } })).status).toBe(400);
  });
});

describe("clean links", () => {
  it("stores an Amazon link without tracking, on create and on edit", async () => {
    const listId = await newList();
    const long = "https://www.amazon.de/-/da/gp/product/B0CZXM4HD8/ref=ox_sc_act_title_1?smid=A3JWKAKR8XB7XF&th=1";
    const created = await wishesRoute.POST(req("POST", { title: "W", url: long }, alice), ctx({ id: listId }));
    const { wish } = await created.json();
    expect(wish.url).toBe("https://www.amazon.de/dp/B0CZXM4HD8");
    const patched = await wishRoute.PATCH(req("PATCH", { url: long.replace("B0CZXM4HD8", "B000000001") }, alice), ctx({ id: listId, wishId: wish.id }));
    expect((await patched.json()).wish.url).toBe("https://www.amazon.de/dp/B000000001");
  });
});

describe("automatic price from the product link", () => {
  const createWish = async (listId: string, body: object) => {
    const response = await wishesRoute.POST(req("POST", body, alice), ctx({ id: listId }));
    return { response, wish: (await response.json()).wish };
  };

  it("fills in the price when a wish is created with autoPrice on", async () => {
    const listId = await newList();
    mocks.linkPriceUpdate.mockResolvedValue(linkFound);
    const { response, wish } = await createWish(listId, { title: "XM5", url: "https://www.elgiganten.dk/p", autoPrice: true });
    expect(response.status).toBe(201);
    expect(wish).toMatchObject({ price: 2199, autoPrice: true, priceInfo: { source: "link", store: "elgiganten.dk" } });
  });

  it("still saves the wish when the lookup finds nothing, and skips it without a link or the toggle", async () => {
    const listId = await newList();
    mocks.linkPriceUpdate.mockResolvedValue(null);
    expect((await createWish(listId, { title: "A", url: "https://x.dk", autoPrice: true })).wish).toMatchObject({ price: null, priceInfo: null });
    mocks.linkPriceUpdate.mockClear();
    await createWish(listId, { title: "B", autoPrice: true });
    await createWish(listId, { title: "C", url: "https://x.dk", autoPrice: false });
    expect(mocks.linkPriceUpdate).not.toHaveBeenCalled();
  });

  it("refreshes on PATCH only when automatic prices are turned on or the link changes", async () => {
    const listId = await newList();
    const { wish } = await createWish(listId, { title: "W", url: "https://a.dk", price: 100 });
    const c = ctx({ id: listId, wishId: wish.id });
    mocks.linkPriceUpdate.mockResolvedValue(linkFound);

    const unrelated = await wishRoute.PATCH(req("PATCH", { note: "n" }, alice), c);
    expect((await unrelated.json()).wish.price).toBe(100);
    expect(mocks.linkPriceUpdate).not.toHaveBeenCalled();

    const on = await wishRoute.PATCH(req("PATCH", { autoPrice: true }, alice), c);
    expect((await on.json()).wish).toMatchObject({ price: 2199, priceInfo: { source: "link" } });
    expect(mocks.linkPriceUpdate).toHaveBeenCalledTimes(1);

    await wishRoute.PATCH(req("PATCH", { title: "renamed", price: 2199 }, alice), c);
    expect(mocks.linkPriceUpdate).toHaveBeenCalledTimes(1);

    mocks.linkPriceUpdate.mockResolvedValue({ ...linkFound, price: 1800 });
    const moved = await wishRoute.PATCH(req("PATCH", { url: "https://b.dk" }, alice), c);
    expect((await moved.json()).wish.price).toBe(1800);
    expect(mocks.linkPriceUpdate).toHaveBeenLastCalledWith("https://b.dk");
  });

  it("cannot be spoofed: clients cannot send price metadata", async () => {
    const listId = await newList();
    const { wish } = await createWish(listId, {
      title: "W",
      price: 1,
      priceInfo: { source: "search", store: "Fake", sourceUrl: null, checkedAt: "x" },
    });
    expect(wish.priceInfo.source).toBe("manual");
  });

  describe("POST .../price (refresh)", () => {
    it("requires the owner and a link", async () => {
      const listId = await newList();
      const { wish } = await createWish(listId, { title: "No link" });
      const c = ctx({ id: listId, wishId: wish.id });
      expect((await priceRoute.POST(req("POST", undefined), c)).status).toBe(401);
      expect((await priceRoute.POST(req("POST", undefined, bob), c)).status).toBe(404);
      const response = await priceRoute.POST(req("POST", undefined, alice), c);
      expect(response.status).toBe(400);
      expect((await response.json()).error.code).toBe("no_link");
    });

    it("updates the price from the link, or reports that nothing was found", async () => {
      const listId = await newList();
      const { wish } = await createWish(listId, { title: "W", url: "https://a.dk", price: 100 });
      const c = ctx({ id: listId, wishId: wish.id });

      mocks.linkPriceUpdate.mockResolvedValue(null);
      const none = await (await priceRoute.POST(req("POST", undefined, alice), c)).json();
      expect(none).toMatchObject({ found: false, wish: { price: 100 } });

      mocks.linkPriceUpdate.mockResolvedValue(linkFound);
      const some = await (await priceRoute.POST(req("POST", undefined, alice), c)).json();
      expect(some).toMatchObject({ found: true, wish: { price: 2199, priceInfo: { source: "link" } } });
    });
  });
});

const check = {
  level: "good" as const,
  host: "elgiganten.dk",
  checkedAt: "2026-12-17T10:00:00.000Z",
  facts: [{ key: "knownRetailer", tone: "good" as const }],
  summary: null,
};

describe("POST /api/lookup/site-check", () => {
  it("requires sign-in, validates the body and returns the check", async () => {
    expect((await siteCheckRoute.POST(req("POST", { url: "https://shop.dk" }))).status).toBe(401);
    expect((await siteCheckRoute.POST(req("POST", {}, alice))).status).toBe(400);
    expect((await siteCheckRoute.POST(req("POST", { url: `https://shop.dk/${"a".repeat(2000)}` }, alice))).status).toBe(400);
    mocks.checkSite.mockResolvedValue(check);
    const response = await siteCheckRoute.POST(req("POST", { url: "https://www.elgiganten.dk/p" }, alice));
    expect(response.status).toBe(200);
    expect((await response.json()).check).toEqual(check);
    expect(mocks.checkSite).toHaveBeenCalledWith("https://www.elgiganten.dk/p");
  });

  it("answers 400 unsafe_url for addresses we must not fetch", async () => {
    mocks.checkSite.mockRejectedValue(new UnsafeUrlError("no"));
    const response = await siteCheckRoute.POST(req("POST", { url: "http://10.0.0.1/" }, alice));
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("unsafe_url");
  });

  it("rate limits per user", async () => {
    mocks.checkSite.mockResolvedValue(check);
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) statuses.push((await siteCheckRoute.POST(req("POST", { url: "https://shop.dk" }, alice))).status);
    expect(statuses.slice(0, 10).every((s) => s === 200)).toBe(true);
    expect(statuses[10]).toBe(429);
    expect((await siteCheckRoute.POST(req("POST", { url: "https://shop.dk" }, bob))).status).toBe(200);
  });
});

describe("shop check when saving wishes", () => {
  const createWish = async (listId: string, body: object) => {
    const response = await wishesRoute.POST(req("POST", body, alice), ctx({ id: listId }));
    return (await response.json()).wish;
  };

  it("stores the check for a new wish with a link, and nothing without one", async () => {
    const listId = await newList();
    mocks.siteCheckForUrl.mockResolvedValue(check);
    expect((await createWish(listId, { title: "A", url: "https://www.elgiganten.dk/p" })).siteCheck).toEqual(check);
    expect(mocks.siteCheckForUrl).toHaveBeenCalledWith("https://www.elgiganten.dk/p");
    mocks.siteCheckForUrl.mockClear();
    expect((await createWish(listId, { title: "B" })).siteCheck).toBeNull();
    expect(mocks.siteCheckForUrl).not.toHaveBeenCalled();
  });

  it("saves the wish with no check when the check fails", async () => {
    const listId = await newList();
    expect((await createWish(listId, { title: "A", url: "https://x.dk" })).siteCheck).toBeNull();
  });

  it("runs the price lookup and the shop check together", async () => {
    const listId = await newList();
    mocks.siteCheckForUrl.mockResolvedValue(check);
    mocks.linkPriceUpdate.mockResolvedValue(linkFound);
    expect(await createWish(listId, { title: "A", url: "https://www.elgiganten.dk/p", autoPrice: true })).toMatchObject({
      price: 2199,
      siteCheck: { level: "good" },
    });
  });

  it("re-checks only when the link changes and clears the check when the link is removed", async () => {
    const listId = await newList();
    mocks.siteCheckForUrl.mockResolvedValue(check);
    const wish = await createWish(listId, { title: "W", url: "https://a.dk" });
    const c = ctx({ id: listId, wishId: wish.id });
    mocks.siteCheckForUrl.mockClear();

    const same = await wishRoute.PATCH(req("PATCH", { note: "n", url: "https://a.dk" }, alice), c);
    expect((await same.json()).wish.siteCheck).toEqual(check);
    expect(mocks.siteCheckForUrl).not.toHaveBeenCalled();

    mocks.siteCheckForUrl.mockResolvedValue({ ...check, level: "caution", host: "b.dk" });
    const moved = await wishRoute.PATCH(req("PATCH", { url: "https://b.dk" }, alice), c);
    expect((await moved.json()).wish.siteCheck).toMatchObject({ level: "caution", host: "b.dk" });

    mocks.siteCheckForUrl.mockClear();
    const removed = await wishRoute.PATCH(req("PATCH", { url: null }, alice), c);
    expect((await removed.json()).wish).toMatchObject({ url: null, siteCheck: null });
    expect(mocks.siteCheckForUrl).not.toHaveBeenCalled();
  });

  it("cannot be set by the client", async () => {
    const listId = await newList();
    expect((await createWish(listId, { title: "W", siteCheck: check })).siteCheck).toBeNull();
    const wish = await createWish(listId, { title: "V" });
    const patched = await wishRoute.PATCH(req("PATCH", { siteCheck: check }, alice), ctx({ id: listId, wishId: wish.id }));
    expect((await patched.json()).wish.siteCheck).toBeNull();
  });
});
