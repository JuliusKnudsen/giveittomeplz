import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ShoppingAction, ShoppingSummary, ShoppingView } from "@/lib/shopping";
import * as listRoute from "./shopping/[id]/route";
import * as listsRoute from "./shopping/route";

const request = (method: string, name?: string, body?: unknown, query = "") =>
  new Request(`http://localhost/api/shopping${query}`, {
    method,
    headers: name ? { authorization: `Bearer dev:${name}` } : {},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const at = (id: string) => ({ params: Promise.resolve({ id }) });
const create = async (template = "empty", name = "one") => {
  const response = await listsRoute.POST(request("POST", name, { title: "Uge 1", template, locale: "da" }));
  return { status: response.status, id: ((await response.json()) as { id: string }).id };
};
const read = async (id: string, name?: string) => ((await (await listRoute.GET(request("GET", name), at(id))).json()) as { list: ShoppingView }).list;
const act = (id: string, action: ShoppingAction, name?: string) => listRoute.POST(request("POST", name, action), at(id));
const item = (id: string, categoryId: string | null = null): ShoppingAction => ({ type: "add", entries: [{ id, kind: "item", text: "Mælk", categoryId }] });

describe("shared shopping lists", () => {
  beforeEach(() => {
    process.env.AUTH_MODE = "dev";
    process.env.SPECIAL_UIDS = "dev-one,dev-two";
  });
  afterEach(() => {
    delete process.env.SPECIAL_UIDS;
  });

  it("lets only special users make lists and see the overview", async () => {
    for (const name of [undefined, "someone"]) {
      expect((await create("empty", name ?? "")).status).toBe(404);
      expect((await listsRoute.GET(request("GET", name))).status).toBe(404);
    }
    expect((await create("weekly")).status).toBe(201);
  });

  it("lets a guest with the link add, check off and undo, and tells the other phone", async () => {
    const { id } = await create();
    const before = await read(id, "one");
    expect(before.isOwner).toBe(true);
    const poll = () => listRoute.GET(request("GET", "one", undefined, `?since=${before.version}`), at(id));
    expect((await poll()).status).toBe(204);

    expect((await act(id, item("aaaaaaaa"))).status).toBe(200);
    expect((await poll()).status).toBe(200);
    await act(id, { type: "done", id: "aaaaaaaa", done: true });
    expect((await read(id, "one")).entries[0].doneAt).not.toBeNull();
    await act(id, { type: "done", id: "aaaaaaaa", done: false });
    const guest = await read(id);
    expect([guest.entries[0].doneAt, guest.isOwner]).toEqual([null, false]);
    expect(JSON.stringify(guest)).not.toContain("dev-one");
  });

  it("keeps every item when several people add at the same time, and a repeated action changes nothing", async () => {
    const { id } = await create();
    await Promise.all(Array.from({ length: 10 }, (_, i) => act(id, item(`parallel${i}`))));
    const after = await read(id);
    expect(after.entries).toHaveLength(10);
    await act(id, item("parallel3"));
    expect((await read(id)).version).toBe(after.version);
  });

  it("puts an opened list in another special user's overview, but only the owner can rename or delete it", async () => {
    const { id } = await create();
    const overview = async (name: string) =>
      ((await (await listsRoute.GET(request("GET", name))).json()) as { lists: ShoppingSummary[] }).lists.find((list) => list.id === id);
    expect(await overview("two")).toBeUndefined();
    await read(id, "two");
    expect(await overview("two")).toMatchObject({ isOwner: false });
    for (const name of [undefined, "two"]) {
      expect((await listRoute.PATCH(request("PATCH", name, { title: "x" }), at(id))).status).toBe(404);
      expect((await listRoute.DELETE(request("DELETE", name), at(id))).status).toBe(404);
    }
    expect((await listRoute.PATCH(request("PATCH", "one", { title: "Ny" }), at(id))).status).toBe(200);
    expect((await read(id)).title).toBe("Ny");
    expect((await listRoute.DELETE(request("DELETE", "one"), at(id))).status).toBe(204);
    expect((await listRoute.GET(request("GET"), at(id))).status).toBe(404);
    expect((await act(id, item("aaaaaaaa"))).status).toBe(404);
  });

  it("refuses bad input and a full list", async () => {
    const { id } = await create();
    for (const action of [{ type: "add", entries: [] }, { type: "nope" }, { type: "done", id: "../x", done: true }]) {
      expect((await act(id, action as ShoppingAction)).status).toBe(400);
    }
    for (let n = 0; n < 10; n++) {
      await act(id, { type: "add", entries: Array.from({ length: 50 }, (_, i) => ({ id: `full-${n}-${i}-x`, kind: "item", text: "x", categoryId: null })) });
    }
    expect((await act(id, item("onetoomany"))).status).toBe(409);
    expect((await act(id, { type: "done", id: "full-0-0-x", done: true })).status).toBe(200);
  });
});
