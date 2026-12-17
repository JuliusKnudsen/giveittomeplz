import { beforeEach, describe, expect, it } from "vitest";
import { MemoryRepository } from "@/lib/repository/memory";
import { setRepository } from "@/lib/repository";
import * as listsRoute from "@/app/api/lists/route";
import * as listRoute from "@/app/api/lists/[id]/route";
import * as savedRoute from "@/app/api/saved/route";
import * as savedListRoute from "@/app/api/saved/[listId]/route";
import { resetRateLimits } from "@/lib/server/rate-limit";

process.env.AUTH_MODE = "dev";

const alice = { authorization: "Bearer dev:alice" };
const bob = { authorization: "Bearer dev:bob" };

const request = (method: string, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api", { method, headers });
const ctx = (listId: string) => ({ params: Promise.resolve({ listId }) });

async function createList(headers: Record<string, string>, visibility = "unlisted"): Promise<string> {
  const response = await listsRoute.POST(
    new Request("http://localhost/api", {
      method: "POST",
      headers: { ...headers, "content-type": "application/json" },
      body: JSON.stringify({ title: "Birthday", visibility }),
    }),
  );
  return (await response.json()).list.id;
}

const put = (listId: string, headers: Record<string, string> = bob) =>
  savedListRoute.PUT(request("PUT", headers), ctx(listId));
const status = async (listId: string, headers = bob) =>
  (await (await savedListRoute.GET(request("GET", headers), ctx(listId))).json()).saved;
const saved = async (headers = bob) => (await (await savedRoute.GET(request("GET", headers))).json()).lists;

beforeEach(() => {
  setRepository(new MemoryRepository());
  resetRateLimits();
});

describe("saved lists API", () => {
  it("requires a signed-in user", async () => {
    const id = await createList(alice);
    expect((await savedRoute.GET(request("GET"))).status).toBe(401);
    expect((await savedListRoute.GET(request("GET"), ctx(id))).status).toBe(401);
    expect((await put(id, {})).status).toBe(401);
    expect((await savedListRoute.DELETE(request("DELETE"), ctx(id))).status).toBe(401);
  });

  it("saves, reports state, lists and unsaves a list", async () => {
    const id = await createList(alice, "public");
    expect(await status(id)).toBe(false);

    const first = await put(id);
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({ saved: true });
    expect((await put(id)).status).toBe(200);
    expect(await status(id)).toBe(true);
    expect(await status(id, alice)).toBe(false);

    const lists = await saved();
    expect(lists).toHaveLength(1);
    expect(lists[0]).toMatchObject({ id, title: "Birthday", ownerName: null, wishCount: 0 });
    expect(await saved(alice)).toEqual([]);

    expect((await savedListRoute.DELETE(request("DELETE", bob), ctx(id))).status).toBe(204);
    expect((await savedListRoute.DELETE(request("DELETE", bob), ctx(id))).status).toBe(204);
    expect(await status(id)).toBe(false);
    expect(await saved()).toEqual([]);
  });

  it("rejects your own list, private lists and unknown lists", async () => {
    const own = await createList(alice);
    const own409 = await put(own, alice);
    expect(own409.status).toBe(409);
    expect((await own409.json()).error.code).toBe("own_list");

    const secret = await createList(alice, "private");
    expect((await put(secret)).status).toBe(404);
    expect((await put("missing12345")).status).toBe(404);
    expect((await put("../bad")).status).toBe(404);
    expect(await saved()).toEqual([]);
  });

  it("skips lists that were deleted or made private", async () => {
    const gone = await createList(alice);
    const hidden = await createList(alice);
    const kept = await createList(alice);
    for (const id of [gone, hidden, kept]) await put(id);

    const patch = (id: string, body: unknown) =>
      listRoute.PATCH(
        new Request("http://localhost/api", {
          method: "PATCH",
          headers: { ...alice, "content-type": "application/json" },
          body: JSON.stringify(body),
        }),
        { params: Promise.resolve({ id }) },
      );
    await patch(hidden, { visibility: "private" });
    await listRoute.DELETE(request("DELETE", alice), { params: Promise.resolve({ id: gone }) });

    expect((await saved()).map((l: { id: string }) => l.id)).toEqual([kept]);
  });

  it("rate limits per user", async () => {
    const id = await createList(alice);
    let last = 200;
    for (let i = 0; i < 61; i++) last = (await savedListRoute.GET(request("GET", bob), ctx(id))).status;
    expect(last).toBe(429);
    expect((await savedListRoute.GET(request("GET", alice), ctx(id))).status).toBe(200);
  });
});
