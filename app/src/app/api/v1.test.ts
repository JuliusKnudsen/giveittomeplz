import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiItem, apiList } from "@/lib/list-api";
import { getRepository } from "@/lib/repository";
import { resetRateLimits } from "@/lib/server/rate-limit";
import type { ListKey, ShoppingAction, ShoppingView } from "@/lib/shopping";
import * as keyRoute from "./shopping/[id]/keys/[keyId]/route";
import * as keysRoute from "./shopping/[id]/keys/route";
import * as webListRoute from "./shopping/[id]/route";
import * as webListsRoute from "./shopping/route";
import * as clearRoute from "./v1/lists/[id]/clear-checked/route";
import * as itemRoute from "./v1/lists/[id]/items/[itemId]/route";
import * as itemsRoute from "./v1/lists/[id]/items/route";
import * as listRoute from "./v1/lists/[id]/route";
import * as suggestionsRoute from "./v1/lists/[id]/suggestions/route";

const request = (method: string, token: string | null, body?: unknown, headers: Record<string, string> = {}, query = "") =>
  new Request(`http://localhost/api${query}`, {
    method,
    headers: { ...(token && { authorization: `Bearer ${token}` }), ...headers },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
const params = <T extends Record<string, string>>(values: T) => ({ params: Promise.resolve(values) });
const OWNER = "dev:one";

async function newList(kind = "shopping", template = "categories") {
  const response = await webListsRoute.POST(request("POST", OWNER, { kind, title: "Indkøb", template, locale: "da" }));
  return ((await response.json()) as { id: string }).id;
}
async function newKey(id: string, name = "Home Assistant") {
  const response = await keysRoute.POST(request("POST", OWNER, { name }), params({ id }));
  return (await response.json()) as { keys: ListKey[]; secret: string };
}

type Result = { status: string; item: ApiItem };
type Problem = { error: { code: string; message: string; field: string | null } };

describe("the list API for programs", () => {
  let id: string;
  let secret: string;
  const read = async () => (await (await listRoute.GET(request("GET", secret), params({ id }))).json()) as ReturnType<typeof apiList>;
  const post = (items: unknown, headers?: Record<string, string>) => itemsRoute.POST(request("POST", secret, { items }, headers), params({ id }));
  const add = async (...items: unknown[]) => (await (await post(items)).json()) as { version: number; results: Result[] };
  const patch = (itemId: string, body: unknown) => itemRoute.PATCH(request("PATCH", secret, body), params({ id, itemId }));
  const remove = (itemId: string) => itemRoute.DELETE(request("DELETE", secret), params({ id, itemId }));
  const suggest = async (query = "") =>
    ((await (await suggestionsRoute.GET(request("GET", secret, undefined, {}, query), params({ id }))).json()) as { suggestions: { name: string; category: string | null; times_added: number }[] }).suggestions;
  const web = (action: ShoppingAction) => webListRoute.POST(request("POST", null, action), params({ id }));
  const webEntries = async () => ((await (await webListRoute.GET(request("GET", null), params({ id }))).json()) as { list: ShoppingView }).list.entries;

  beforeEach(async () => {
    process.env.AUTH_MODE = "dev";
    process.env.SPECIAL_UIDS = "dev-one";
    resetRateLimits();
    id = await newList();
    ({ secret } = await newKey(id));
  });
  afterEach(() => {
    delete process.env.SPECIAL_UIDS;
    vi.useRealTimers();
  });

  it("refuses a missing, wrong or revoked token with 401, and another list with 404", async () => {
    const status = async (token: string | null, list = id) => (await listRoute.GET(request("GET", token), params({ id: list }))).status;
    expect(await status(null)).toBe(401);
    expect(await status("nope")).toBe(401);
    expect(await status(OWNER)).toBe(401);
    expect(await status(`plz_${"A".repeat(43)}`)).toBe(401);
    expect(await status(secret)).toBe(200);
    const other = await newList();
    expect(await status(secret, other)).toBe(404);
    expect((await itemsRoute.POST(request("POST", secret, { items: [{ name: "x" }] }), params({ id: other }))).status).toBe(404);
    // The key opens nothing else, and only the owner handles keys.
    expect((await webListsRoute.GET(request("GET", secret))).status).toBe(404);
    expect((await keysRoute.GET(request("GET", secret), params({ id }))).status).toBe(404);
    expect((await keysRoute.POST(request("POST", "dev:two", { name: "x" }), params({ id }))).status).toBe(404);
    expect((await keysRoute.POST(request("POST", OWNER, { name: "x" }), params({ id: await newList("todo", "empty") }))).status).toBe(404);

    const { keys } = (await (await keysRoute.GET(request("GET", OWNER), params({ id }))).json()) as { keys: ListKey[] };
    expect(keys).toMatchObject([{ name: "Home Assistant" }]);
    expect(keys[0].lastUsedAt).not.toBeNull();
    expect(JSON.stringify(keys)).not.toContain(secret);
    await keyRoute.DELETE(request("DELETE", OWNER), params({ id, keyId: keys[0].id }));
    expect(await status(secret)).toBe(401);
    expect((await getRepository().getShoppingList(id))?.history).toBeUndefined();
  });

  it("adds the amount when the same item comes twice", async () => {
    const first = await add({ name: "Mælk", quantity: 2, unit: "l", category: "mejeri" });
    expect(first.results).toMatchObject([
      { status: "created", item: { name: "Mælk", quantity: 2, unit: "l", category: "Mejeri", checked: false, position: 1, added_by: "Home Assistant", checked_at: null } },
    ]);
    const second = await add({ text: "1 liter  mælk" }, { name: "MÆLK" }, { name: "mælk", quantity: 1, unit: "stk" });
    expect(second.results.map((result) => result.status)).toEqual(["merged", "unchanged", "unchanged"]);
    expect((await read()).items).toMatchObject([{ name: "Mælk", quantity: 3, unit: "l" }]);
    expect((await add({ name: "Mælk" })).version).toBe(second.version);
  });

  it("reopens a checked item with the new amount, and leaves one that already has the wanted state alone", async () => {
    const [{ item }] = (await add({ name: "Smør", quantity: 2, unit: "pk", category: "Mejeri" })).results;
    const checked = (await (await patch(item.id, { checked: true })).json()) as { version: number; item: ApiItem };
    expect(checked.item).toMatchObject({ checked: true, position: null });
    expect(checked.item.checked_at).not.toBeNull();
    expect(await (await patch(item.id, { checked: true })).json()).toEqual(checked);
    expect((await add({ text: "en pakke smør" })).results).toMatchObject([{ status: "reopened", item: { id: item.id, quantity: 1, unit: "pk", category: "Mejeri", checked: false } }]);
  });

  it("splits speech and keeps Danish letters", async () => {
    const { results } = await add({ text: "500 g hakket oksekød" }, { text: "Rødgrød med fløde på Ærø" }, { name: "2 liter æblemost", note: "økologisk" });
    expect(results.map(({ item }) => [item.quantity, item.unit, item.name, item.note])).toEqual([
      [500, "g", "hakket oksekød", null],
      [null, null, "Rødgrød med fløde på Ærø", null],
      [null, null, "2 liter æblemost", "økologisk"],
    ]);
    expect((await webEntries()).at(-2)).toMatchObject({ text: "Rødgrød med fløde på Ærø" });
  });

  it("gives a new ETag after a change on the website, and 304 without one", async () => {
    const get = (etag?: string) => listRoute.GET(request("GET", secret, undefined, etag ? { "if-none-match": etag } : {}), params({ id }));
    const first = await get();
    const etag = first.headers.get("etag")!;
    const { version } = (await first.json()) as { version: number };
    for (const known of [etag, `W/${etag}`, `"x", ${etag}`]) {
      const same = await get(known);
      expect([same.status, await same.text()]).toEqual([304, ""]);
    }
    await web({ type: "add", entries: [{ id: "fromtheweb", kind: "item", text: "Løg", categoryId: null }] });
    const changed = await get(etag);
    expect(changed.status).toBe(200);
    expect(changed.headers.get("etag")).not.toBe(etag);
    const list = (await changed.json()) as ReturnType<typeof apiList>;
    expect(list.version).toBe(version + 1);
    expect(list).toMatchObject({ id, name: "Indkøb", open_count: 1, items: [{ id: "fromtheweb", name: "Løg", quantity: null, added_by: null }] });
    expect(list.categories[0]).toBe("Frugt og grønt");
    expect(JSON.stringify(list)).not.toContain("dev-one");
  });

  it("adds once for the same Idempotency-Key, for a day", async () => {
    const headers = { "idempotency-key": "abc-1" };
    const send = async () => (await post([{ name: "Æg", quantity: 10 }], headers)).json();
    const first = await send();
    await add({ name: "Ost" });
    expect(await send()).toEqual(first);
    expect((await read()).items.find((item) => item.name === "Æg")?.quantity).toBe(10);
    vi.useFakeTimers({ now: Date.now() + 25 * 3600_000, toFake: ["Date"] });
    await send();
    expect((await read()).items.find((item) => item.name === "Æg")?.quantity).toBe(20);
  });

  it("saves nothing when one of several items is wrong, and says which", async () => {
    const before = await read();
    const wrong: [unknown, string, string | null][] = [
      [[{ name: "Ris" }, { name: "Pasta", quantity: -1 }], "invalid_quantity", "items[1].quantity"],
      [[{ name: "Ris" }, { name: "  " }], "invalid_name", "items[1].name"],
      [[{ name: "Ris" }, { name: "x".repeat(121) }], "invalid_name", "items[1].name"],
      [[{ name: "Ris" }, {}], "invalid_name", "items[1].name"],
      [[{ name: "Ris" }, { name: "a", text: "b" }], "invalid_name", "items[1].name"],
      [[{ name: "Ris" }, { name: "Is", category: "Findes ikke" }], "unknown_category", "items[1].category"],
      [[{ name: "Ris" }, { name: "Is", amount: 2 }], "unknown_field", "items[1].amount"],
      [[], "invalid_items", "items"],
      [Array.from({ length: 51 }, () => ({ name: "Ris" })), "invalid_items", "items"],
    ];
    for (const [items, code, field] of wrong) {
      const response = await post(items);
      expect(response.status).toBe(400);
      expect(((await response.json()) as Problem).error).toMatchObject({ code, field });
    }
    expect(await read()).toEqual(before);
    const raw = (body: string) => itemsRoute.POST(request("POST", secret, body), params({ id }));
    expect((await raw("{")).status).toBe(400);
    expect((await raw(JSON.stringify("x".repeat(70_000)))).status).toBe(413);
  });

  it("changes, moves, deletes and clears", async () => {
    const { results } = await add({ name: "A", category: "Frost" }, { name: "B", category: "Frost" }, { name: "C", category: "Frost" }, { name: "D" });
    const [a, b, c, d] = results.map(({ item }) => item.id);
    const order = async () => (await read()).items.map((item) => `${item.name}${item.position ?? "-"}`);
    expect(await order()).toEqual(["D1", "A1", "B2", "C3"]);
    expect(await (await patch(c, { position: 1 })).json()).toMatchObject({ item: { name: "C", position: 1 } });
    expect(await order()).toEqual(["D1", "C1", "A2", "B3"]);
    await patch(c, { position: 99 });
    expect(await order()).toEqual(["D1", "A1", "B2", "C3"]);
    const { version } = await read();
    for (const same of [{ position: 3 }, { name: "C", category: "frost" }, {}]) expect(await (await patch(c, same)).json()).toMatchObject({ version });
    await patch(d, { category: "Frost", position: 2, quantity: 2, unit: "pk", note: "stor" });
    expect(await order()).toEqual(["A1", "D2", "B3", "C4"]);
    expect((await (await patch(d, { quantity: null, unit: null, note: null, category: null })).json()) as { item: ApiItem }).toMatchObject({
      item: { name: "D", quantity: null, unit: null, note: null, category: null },
    });
    expect((await patch("nosuchitem", { name: "x" })).status).toBe(404);
    expect((await patch(a, { checked: null })).status).toBe(400);

    const category = (await webEntries()).find((entry) => entry.kind === "category")!;
    expect((await patch(category.id, { name: "x" })).status).toBe(404);
    const deleted = await (await remove(a)).json();
    expect(await (await remove(a)).json()).toEqual(deleted);
    expect(await (await remove(category.id)).json()).toEqual(deleted);

    await patch(b, { checked: true });
    await web({ type: "done", id: c, done: true });
    expect((await patch(b, { position: 1 })).status).toBe(400);
    const clear = async () => (await (await clearRoute.POST(request("POST", secret), params({ id }))).json()) as { version: number; removed: number };
    const cleared = await clear();
    expect(cleared.removed).toBe(2);
    expect(await clear()).toEqual({ version: cleared.version, removed: 0 });
    expect(await order()).toEqual(["D1"]);
  });

  it("suggests what is bought often, also from the website, and remembers the category", async () => {
    const { results } = await add({ name: "Mælk", unit: "l", category: "Mejeri" }, { name: "Smør" });
    // Moved by hand on the website: next time it goes there by itself.
    const dairy = (await webEntries()).find((entry) => entry.text === "Mejeri")!;
    await web({ type: "move", id: results[1].item.id, categoryId: dairy.id });
    await web({ type: "add", entries: [{ id: "web-entry", kind: "item", text: "Økologisk mælk", categoryId: null }] });
    expect(await suggest()).toEqual([]);
    for (const { id: itemId } of (await read()).items) await remove(itemId);
    await add({ name: "mælk" });
    await remove((await read()).items[0].id);
    expect(await suggest()).toMatchObject([{ name: "mælk", category: "Mejeri", times_added: 2 }, { name: "Økologisk mælk" }, { name: "Smør", category: "Mejeri" }]);
    expect((await suggest("?q=M%C3%86&limit=5")).map((item) => item.name)).toEqual(["mælk", "Økologisk mælk"]);
    expect(await suggest("?limit=1")).toHaveLength(1);
    expect((await suggestionsRoute.GET(request("GET", secret, undefined, {}, "?limit=0"), params({ id }))).status).toBe(400);
    expect((await add({ name: "Smør" })).results[0].item.category).toBe("Mejeri");
  });

  it("does not count an undo as buying again, but counts a real return", async () => {
    await web({ type: "add", entries: [{ id: "kaffe-entry", kind: "item", text: "Kaffe", categoryId: null }] });
    await web({ type: "done", id: "kaffe-entry", done: true });
    await web({ type: "done", id: "kaffe-entry", done: false });
    const times = async () => (await getRepository().getShoppingList(id))!.history!.find((item) => item.name === "Kaffe")!.times;
    expect(await times()).toBe(1);
    await web({ type: "done", id: "kaffe-entry", done: true });
    vi.useFakeTimers({ now: Date.now() + 3 * 24 * 3600_000, toFake: ["Date"] });
    await web({ type: "done", id: "kaffe-entry", done: false });
    expect(await times()).toBe(2);
  });

  it("limits each key to 120 requests a minute", async () => {
    const get = () => listRoute.GET(request("GET", secret), params({ id }));
    for (let n = 0; n < 120; n++) expect((await get()).status).toBe(200);
    const blocked = await get();
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(((await blocked.json()) as Problem).error.code).toBe("rate_limited");
  });

  it("answers 409 when the list is full, and changes nothing", async () => {
    for (let n = 0; n < 10; n++) await post(Array.from({ length: 49 }, (_, i) => ({ name: `vare ${n}-${i}` })));
    const { version } = await read();
    const response = await post([{ name: "en" }, { name: "to" }, { name: "tre" }]);
    expect([response.status, ((await response.json()) as Problem).error.code]).toEqual([409, "list_full"]);
    expect((await read()).version).toBe(version);
  });

  it("keeps the amount when the text is corrected by an older page, and lets the website change it", async () => {
    const [{ item }] = (await add({ name: "Mel", quantity: 2, unit: "kg" })).results;
    await web({ type: "edit", id: item.id, text: "Hvedemel", categoryId: null });
    expect((await read()).items[0]).toMatchObject({ name: "Hvedemel", quantity: 2, unit: "kg" });
    await web({ type: "edit", id: item.id, text: "Hvedemel", categoryId: null, quantity: 3, unit: "", note: "fuldkorn" });
    expect((await read()).items[0]).toMatchObject({ quantity: 3, unit: null, note: "fuldkorn" });
  });
});
