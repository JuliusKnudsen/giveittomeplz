import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getRepository, setRepository } from "@/lib/repository";
import { MemoryRepository } from "@/lib/repository/memory";
import { forgetSiteAccess } from "@/lib/server/admin";
import { resetRateLimits } from "@/lib/server/rate-limit";
import type { ListKind, ListSharing, ShoppingSummary, ShoppingView } from "@/lib/shopping";
import * as otherRoute from "./other/route";
import * as listsRoute from "./shopping/route";
import * as listRoute from "./shopping/[id]/route";
import * as peopleRoute from "./shopping/[id]/people/route";
import * as personRoute from "./shopping/[id]/people/[uid]/route";

const request = (name: string | undefined, method = "GET", body?: unknown, query = "") =>
  new Request(`http://localhost/api/shopping${query}`, {
    method,
    headers: name ? { authorization: `Bearer dev:${name}` } : {},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const at = (id: string) => ({ params: Promise.resolve({ id }) });
const create = async (kind: ListKind) =>
  ((await (await listsRoute.POST(request("owner", "POST", { kind, title: "Fælles", template: "empty", locale: "da" }))).json()) as { id: string }).id;
const get = (id: string, name?: string, query = "") => listRoute.GET(request(name, "GET", undefined, query), at(id));
const view = async (id: string, name?: string) => ((await (await get(id, name)).json()) as { list: ShoppingView }).list;
const add = (id: string, name?: string) =>
  listRoute.POST(request(name, "POST", { type: "add", entries: [{ id: `entry-${name}`, kind: "item", text: "x", categoryId: null }] }), at(id));
const access = async (id: string, name?: string) => [(await get(id, name)).status, (await add(id, name)).status];
const link = (id: string, value: string, name = "owner") => listRoute.PATCH(request(name, "PATCH", { link: value }), at(id));
const person = (id: string, body: unknown, name = "owner") => peopleRoute.POST(request(name, "POST", body), at(id));
const remove = (id: string, uid: string, name = "owner") =>
  personRoute.DELETE(request(name, "DELETE"), { params: Promise.resolve({ id, uid }) });
const overview = async (kind: ListKind, name: string) => {
  const response = await listsRoute.GET(request(name, "GET", undefined, `?kind=${kind}`));
  return response.status === 200 ? ((await response.json()) as { lists: ShoppingSummary[]; canCreate: boolean }) : response.status;
};

describe("sharing lists", () => {
  beforeEach(async () => {
    process.env.AUTH_MODE = "dev";
    process.env.SPECIAL_UIDS = "dev-owner,dev-special";
    setRepository(new MemoryRepository());
    forgetSiteAccess();
    resetRateLimits();
    for (const name of ["owner", "special", "guest", "friend"]) await otherRoute.GET(request(name));
  });
  afterEach(() => {
    delete process.env.SPECIAL_UIDS;
    setRepository(undefined);
    forgetSiteAccess();
  });

  it("keeps a new todo list private, while a shopping list is open to everyone with the link", async () => {
    const todo = await create("todo");
    for (const name of [undefined, "guest", "special"]) expect(await access(todo, name)).toEqual([404, 404]);
    expect(await access(todo, "owner")).toEqual([200, 200]);
    expect(await access(await create("shopping"))).toEqual([200, 200]);
  });

  it("lets the owner decide what the link gives, and tells open pages about it", async () => {
    const id = await create("shopping");
    const before = await view(id);
    expect(before.canEdit).toBe(true);
    await link(id, "view");
    expect((await get(id, undefined, `?since=${before.version}`)).status).toBe(200);
    expect(await view(id)).toMatchObject({ canEdit: false, isOwner: false });
    expect(await access(id)).toEqual([200, 403]);
    expect(await access(id, "owner")).toEqual([200, 200]);
    const { version } = await view(id);
    await link(id, "none");
    // Also the cheap "anything new?" question must stop answering.
    for (const query of ["", `?since=${version}`, `?since=${version + 1}`]) expect((await get(id, undefined, query)).status).toBe(404);
    for (const name of ["guest", "special"]) expect((await link(id, "edit", name)).status).toBe(404);
  });

  it("adds people by email who can view or edit, and takes them off again", async () => {
    const id = await create("todo");
    expect((await person(id, { email: "guest@example.com", role: "view" })).status).toBe(200);
    expect(await access(id, "guest")).toEqual([200, 403]);
    const shared = (await (await person(id, { uid: "dev-guest", role: "edit" })).json()) as ListSharing;
    expect(shared).toEqual({ link: "none", people: [{ uid: "dev-guest", role: "edit", name: "guest@example.com" }] });
    expect(await access(id, "guest")).toEqual([200, 200]);
    // They find it in their own overview and menu, but cannot make lists.
    expect(await overview("todo", "guest")).toMatchObject({ canCreate: false, lists: [{ id, isOwner: false }] });
    expect(await overview("shopping", "guest")).toBe(404);
    expect(await (await otherRoute.GET(request("guest"))).json()).toEqual({ songs: false, shopping: false, todo: true, admin: false });
    expect((await listsRoute.POST(request("guest", "POST", { kind: "todo", title: "x", template: "empty", locale: "da" }))).status).toBe(404);

    await remove(id, "dev-guest");
    expect(await access(id, "guest")).toEqual([404, 404]);
    expect(await overview("todo", "guest")).toBe(404);
  });

  it("adds people by the name on their profile, never by a guessed id", async () => {
    const id = await create("shopping");
    expect((await person(id, { uid: "dev-friend", role: "view" })).status).toBe(404);
    await getRepository().upsertProfile("dev-friend", "Freja Friis");
    expect(await (await person(id, { uid: "dev-friend", role: "view" })).json()).toMatchObject({ people: [{ name: "Freja Friis" }] });
    // A link that gives more than the person was given wins.
    expect(await access(id, "friend")).toEqual([200, 200]);
  });

  it("only lets the owner see and change who is on the list", async () => {
    const id = await create("shopping");
    await person(id, { email: "friend@example.com", role: "edit" });
    for (const name of [undefined, "friend", "special"]) {
      expect((await peopleRoute.GET(request(name), at(id))).status).toBe(404);
      expect((await person(id, { email: "guest@example.com", role: "edit" }, name ?? "")).status).toBe(404);
      expect((await remove(id, "dev-friend", name ?? "")).status).toBe(404);
    }
    expect(JSON.stringify(await view(id, "friend"))).not.toMatch(/dev-|example\.com/);
    expect((await person(id, { email: "nobody@example.com", role: "edit" })).status).toBe(404);
    expect((await person(id, { email: "owner@example.com", role: "edit" })).status).toBe(409);
    for (const bad of [{ email: "x", role: "edit" }, { email: "guest@example.com", role: "owner" }]) expect((await person(id, bad)).status).toBe(400);
  });

  it("moves old private todos into a private list the first time", async () => {
    await getRepository().addTodos("dev-owner", ["Mal væg", "Køb hylde"]);
    const first = await overview("todo", "owner");
    expect(first).toMatchObject({ canCreate: true, lists: [{ title: "Min todo-liste", open: 2, isOwner: true }] });
    expect(await overview("todo", "owner")).toEqual(first);
    const { id } = (first as { lists: ShoppingSummary[] }).lists[0];
    expect((await view(id, "owner")).entries.map((entry) => entry.text)).toEqual(["Mal væg", "Køb hylde"]);
    expect(await access(id, "special")).toEqual([404, 404]);
  });
});
