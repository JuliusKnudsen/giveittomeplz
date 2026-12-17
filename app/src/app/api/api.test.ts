import { beforeEach, describe, expect, it, vi } from "vitest";

// Saving a wish with a link starts a shop check; tests must never reach the network.
vi.mock("@/lib/server/trust", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/server/trust")>()),
  siteCheckForUrl: vi.fn().mockResolvedValue(null),
}));
import { MemoryRepository } from "@/lib/repository/memory";
import { setRepository } from "@/lib/repository";
import * as listsRoute from "@/app/api/lists/route";
import * as listRoute from "@/app/api/lists/[id]/route";
import * as wishesRoute from "@/app/api/lists/[id]/wishes/route";
import * as wishRoute from "@/app/api/lists/[id]/wishes/[wishId]/route";
import * as reservationRoute from "@/app/api/lists/[id]/wishes/[wishId]/reservation/route";
import * as profileRoute from "@/app/api/profile/route";
import * as profilesRoute from "@/app/api/profiles/route";
import { resetRateLimits } from "@/lib/server/rate-limit";

process.env.AUTH_MODE = "dev";

const alice = { authorization: "Bearer dev:alice" };
const bob = { authorization: "Bearer dev:bob" };

function request(method: string, body?: unknown, headers: Record<string, string> = {}) {
  return new Request("http://localhost/api", {
    method,
    headers: { "content-type": "application/json", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const ctx = <T extends Record<string, string>>(params: T) => ({ params: Promise.resolve(params) });

async function createListAs(headers: Record<string, string>, body: unknown = { title: "Birthday" }) {
  const response = await listsRoute.POST(request("POST", body, headers));
  const payload = await response.clone().json();
  return { response, list: payload.list, payload };
}

async function createWish(listId: string, headers = alice, body: unknown = { title: "Book" }) {
  const response = await wishesRoute.POST(request("POST", body, headers), ctx({ id: listId }));
  return { response, wish: (await response.json()).wish };
}

beforeEach(() => {
  setRepository(new MemoryRepository());
  resetRateLimits();
});

describe("authentication", () => {
  it("answers in the visitor's language", async () => {
    const message = async (headers: Record<string, string>) => (await (await listsRoute.GET(request("GET", undefined, headers))).json()).error;
    expect(await message({ cookie: "locale=en" })).toEqual({ code: "unauthorized", message: "You need to be signed in." });
    expect((await message({})).message).toBe("Du skal være logget ind.");
    expect((await message({ "accept-language": "en-GB,en;q=0.9" })).message).toBe("You need to be signed in.");
    expect((await message({ cookie: "locale=da", "accept-language": "en" })).message).toBe("Du skal være logget ind.");
  });

  it("rejects requests without a valid token", async () => {
    expect((await listsRoute.GET(request("GET"))).status).toBe(401);
    expect((await listsRoute.POST(request("POST", { title: "x" }, { authorization: "Bearer nope" }))).status).toBe(401);
  });

  it("rejects dev tokens when dev auth is disabled", async () => {
    process.env.AUTH_MODE = "off";
    try {
      expect((await listsRoute.GET(request("GET", undefined, alice))).status).toBe(401);
    } finally {
      process.env.AUTH_MODE = "dev";
    }
  });
});

describe("lists (owner)", () => {
  it("creates and lists own lists only", async () => {
    const { response, list } = await createListAs(alice);
    expect(response.status).toBe(201);
    expect(list).toMatchObject({ title: "Birthday", visibility: "unlisted", ownerId: "dev-alice" });

    const mine = await (await listsRoute.GET(request("GET", undefined, alice))).json();
    expect(mine.lists).toHaveLength(1);
    const theirs = await (await listsRoute.GET(request("GET", undefined, bob))).json();
    expect(theirs.lists).toHaveLength(0);
  });

  it("validates input", async () => {
    const { response, payload } = await createListAs(alice, { title: "" });
    expect(response.status).toBe(400);
    expect(payload.error.code).toBe("invalid_input");

    const bad = await listsRoute.POST(
      new Request("http://localhost/api", { method: "POST", headers: alice, body: "{nope" }),
    );
    expect(bad.status).toBe(400);
  });

  it("hides other people's lists as 404 and blocks changes", async () => {
    const { list } = await createListAs(alice);
    const c = ctx({ id: list.id });
    expect((await listRoute.GET(request("GET", undefined, bob), c)).status).toBe(404);
    expect((await listRoute.PATCH(request("PATCH", { title: "hax" }, bob), c)).status).toBe(404);
    expect((await listRoute.DELETE(request("DELETE", undefined, bob), c)).status).toBe(404);
    expect((await createWish(list.id, bob)).response.status).toBe(404);
    expect((await listRoute.GET(request("GET", undefined, alice), c)).status).toBe(200);
  });

  it("updates and deletes", async () => {
    const { list } = await createListAs(alice);
    const c = ctx({ id: list.id });
    const patched = await listRoute.PATCH(request("PATCH", { title: "New", visibility: "private" }, alice), c);
    expect((await patched.json()).list).toMatchObject({ title: "New", visibility: "private" });
    expect((await listRoute.DELETE(request("DELETE", undefined, alice), c)).status).toBe(204);
    expect((await listRoute.GET(request("GET", undefined, alice), c)).status).toBe(404);
  });

  it("rejects malformed ids", async () => {
    const response = await listRoute.GET(request("GET", undefined, alice), ctx({ id: "../x" }));
    expect(response.status).toBe(404);
  });
});

describe("wishes (owner)", () => {
  it("adds, edits and deletes wishes", async () => {
    const { list } = await createListAs(alice);
    const { response, wish } = await createWish(list.id, alice, { title: "Book", price: 100, url: "https://example.com/b" });
    expect(response.status).toBe(201);

    const c = ctx({ id: list.id, wishId: wish.id });
    const patched = await wishRoute.PATCH(request("PATCH", { title: "Novel", price: null }, alice), c);
    expect((await patched.json()).wish).toMatchObject({ title: "Novel", price: null, url: "https://example.com/b" });

    expect((await wishRoute.DELETE(request("DELETE", undefined, alice), c)).status).toBe(204);
    expect((await wishRoute.DELETE(request("DELETE", undefined, alice), c)).status).toBe(404);
  });

  it("rejects unsafe urls", async () => {
    const { list } = await createListAs(alice);
    const { response } = await createWish(list.id, alice, { title: "x", url: "javascript:alert(1)" });
    expect(response.status).toBe(400);
  });
});

describe("reservations (anonymous visitors)", () => {
  async function setup(visibility: "unlisted" | "public" | "private" = "unlisted") {
    const { list } = await createListAs(alice, { title: "Birthday", visibility });
    const { wish } = await createWish(list.id);
    return { list, wish, c: ctx({ id: list.id, wishId: wish.id }) };
  }

  it("lets a visitor reserve without signing in, and only once", async () => {
    const { c } = await setup();
    const first = await reservationRoute.POST(request("POST", { name: "Anna" }), c);
    expect(first.status).toBe(201);
    expect((await first.json()).token).toBeTruthy();

    const second = await reservationRoute.POST(request("POST", {}), c);
    expect(second.status).toBe(409);
  });

  it("accepts an empty body for a fully anonymous reservation", async () => {
    const { c } = await setup();
    const response = await reservationRoute.POST(new Request("http://localhost/api", { method: "POST" }), c);
    expect(response.status).toBe(201);
  });

  it("never reveals reservations to the owner", async () => {
    const { list, c } = await setup();
    await reservationRoute.POST(request("POST", { name: "Anna" }), c);
    const view = await listRoute.GET(request("GET", undefined, alice), ctx({ id: list.id }));
    const text = JSON.stringify(await view.json());
    expect(text).not.toContain("Anna");
    expect(text).not.toContain("reservation");
  });

  it("cancels only with the reservation token", async () => {
    const { c } = await setup();
    const { token } = await (await reservationRoute.POST(request("POST", {}), c)).json();

    expect((await reservationRoute.DELETE(request("DELETE"), c)).status).toBe(401);
    expect((await reservationRoute.DELETE(request("DELETE", undefined, { "x-reservation-token": "wrong" }), c)).status).toBe(403);
    expect((await reservationRoute.DELETE(request("DELETE", undefined, { "x-reservation-token": token }), c)).status).toBe(204);
    expect((await reservationRoute.POST(request("POST", {}), c)).status).toBe(201);
  });

  it("does not allow reserving on private lists", async () => {
    const { c } = await setup("private");
    expect((await reservationRoute.POST(request("POST", {}), c)).status).toBe(404);
  });

  it("returns 404 for unknown wishes", async () => {
    const { list } = await setup();
    const c = ctx({ id: list.id, wishId: "doesnotexist1" });
    expect((await reservationRoute.POST(request("POST", {}), c)).status).toBe(404);
  });

  it("allows reserving on public lists too", async () => {
    const { c } = await setup("public");
    expect((await reservationRoute.POST(request("POST", {}), c)).status).toBe(201);
  });

  it("rate limits reservation attempts per client", async () => {
    const { c } = await setup();
    const results: number[] = [];
    for (let i = 0; i < 32; i++) {
      results.push((await reservationRoute.POST(request("POST", {}, { "x-forwarded-for": "203.0.113.5" }), c)).status);
    }
    expect(results.slice(0, 1)).toEqual([201]);
    expect(results.at(-1)).toBe(429);
    // Another client is unaffected.
    expect((await reservationRoute.POST(request("POST", {}, { "x-forwarded-for": "203.0.113.6" }), c)).status).toBe(409);
  });
});

describe("star tag (extra wanted)", () => {
  it("saves and edits priority", async () => {
    const { list } = await createListAs(alice);
    const { wish } = await createWish(list.id, alice, { title: "Camera", priority: "high" });
    expect(wish.priority).toBe("high");

    const c = ctx({ id: list.id, wishId: wish.id });
    const patched = await wishRoute.PATCH(request("PATCH", { priority: "normal" }, alice), c);
    expect((await patched.json()).wish.priority).toBe("normal");
    expect((await wishRoute.PATCH(request("PATCH", { priority: "meh" }, alice), c)).status).toBe(400);
  });
});

describe("profiles and search", () => {
  const put = (headers: Record<string, string>, body: unknown) => profileRoute.PUT(request("PUT", body, headers));
  const search = async (q: string, headers: Record<string, string> = {}) => {
    const response = await profilesRoute.GET(
      new Request(`http://localhost/api/profiles?q=${encodeURIComponent(q)}`, { headers }),
    );
    return { response, body: await response.json() };
  };

  it("requires sign-in to manage a profile", async () => {
    expect((await profileRoute.GET(request("GET"))).status).toBe(401);
    expect((await put({}, { displayName: "Anna" })).status).toBe(401);
    expect((await profileRoute.DELETE(request("DELETE"))).status).toBe(401);
  });

  it("is opt-in: nobody is found until they create a profile", async () => {
    expect((await (await profileRoute.GET(request("GET", undefined, alice))).json()).profile).toBeNull();
    expect((await search("alice")).body.profiles).toEqual([]);

    const saved = await put(alice, { displayName: "Alice Andersen" });
    expect(saved.status).toBe(200);
    const { response, body } = await search("alice");
    expect(response.status).toBe(200);
    expect(body.profiles).toEqual([{ id: "dev-alice", displayName: "Alice Andersen" }]);
  });

  it("exposes only the id and name in search results", async () => {
    await put(alice, { displayName: "Alice Andersen" });
    const { body } = await search("andersen");
    expect(Object.keys(body.profiles[0]).sort()).toEqual(["displayName", "id"]);
  });

  it("lets people opt out again", async () => {
    await put(alice, { displayName: "Alice Andersen" });
    expect((await profileRoute.DELETE(request("DELETE", undefined, alice))).status).toBe(204);
    expect((await search("alice")).body.profiles).toEqual([]);
  });

  it("validates names and search queries", async () => {
    expect((await put(alice, { displayName: "A" })).status).toBe(400);
    expect((await put(alice, { displayName: "x".repeat(51) })).status).toBe(400);
    expect((await search("a")).response.status).toBe(400);
    expect((await search("   ")).response.status).toBe(400);
    expect((await search("x".repeat(60))).response.status).toBe(400);
  });

  it("rate limits searching to stop scraping", async () => {
    const headers = { "x-forwarded-for": "198.51.100.7" };
    const statuses: number[] = [];
    for (let i = 0; i < 32; i++) statuses.push((await search("an", headers)).response.status);
    expect(statuses[0]).toBe(200);
    expect(statuses.at(-1)).toBe(429);
  });
});
