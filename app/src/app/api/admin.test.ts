import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { AdminUser, Feature } from "@/lib/features";
import { getRepository, setRepository } from "@/lib/repository";
import { MemoryRepository } from "@/lib/repository/memory";
import { forgetSiteAccess } from "@/lib/server/admin";
import { resetRateLimits } from "@/lib/server/rate-limit";
import * as controlRoute from "./admin/control/route";
import * as usersRoute from "./admin/users/route";
import * as userRoute from "./admin/users/[uid]/route";
import * as otherRoute from "./other/route";
import * as songsRoute from "./other/songs/route";
import * as listsRoute from "./shopping/route";
import * as listRoute from "./shopping/[id]/route";

const request = (name: string | undefined, method = "GET", body?: unknown, query = "") =>
  new Request(`http://localhost/api${query}`, {
    method,
    headers: name ? { authorization: `Bearer dev:${name}` } : {},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const setSpecial = (name: string | undefined, uid: string, special: boolean) =>
  userRoute.PUT(request(name, "PUT", { special }), { params: Promise.resolve({ uid }) });
const setFeature = (name: string | undefined, feature: Feature | string, on: boolean) => controlRoute.PUT(request(name, "PUT", { feature, on }));
const find = async (query: string) => ((await (await usersRoute.POST(request("boss", "POST", { query }))).json()) as { users: AdminUser[] }).users;
const menu = async (name?: string) => {
  const response = await otherRoute.GET(request(name));
  return response.status === 200 ? await response.json() : response.status;
};

describe("the owner's control page", () => {
  beforeEach(async () => {
    process.env.AUTH_MODE = "dev";
    process.env.ADMIN_UIDS = "dev-boss";
    process.env.SPECIAL_UIDS = "dev-listed";
    setRepository(new MemoryRepository());
    forgetSiteAccess();
    resetRateLimits();
    // The dev login only knows people who have been here.
    for (const name of ["boss", "listed", "anna", "bo"]) await menu(name);
  });
  afterEach(() => {
    delete process.env.ADMIN_UIDS;
    delete process.env.SPECIAL_UIDS;
    setRepository(undefined);
    forgetSiteAccess();
  });

  it("does not exist for anyone but the owner, special users included", async () => {
    await setSpecial("boss", "dev-anna", true);
    for (const name of [undefined, "anna", "listed", "bo"]) {
      expect((await controlRoute.GET(request(name))).status).toBe(404);
      expect((await usersRoute.POST(request(name, "POST", { query: "" }))).status).toBe(404);
      expect((await setSpecial(name, "dev-bo", true)).status).toBe(404);
      expect((await setFeature(name, "todo", false)).status).toBe(404);
    }
    expect(await getRepository().getSiteAccess()).toEqual({ special: ["dev-anna"], switches: {} });
  });

  it("finds people and makes them special users, and takes it back", async () => {
    expect(await find("ANNA@")).toMatchObject([{ uid: "dev-anna", special: false, fixed: false }]);
    expect(await menu("anna")).toBe(404);
    expect((await setSpecial("boss", "dev-anna", true)).status).toBe(204);
    expect(await menu("anna")).toEqual({ songs: true, shopping: true, todo: true, admin: false });
    expect(await find("anna")).toMatchObject([{ special: true }]);
    const { special } = (await (await controlRoute.GET(request("boss"))).json()) as { special: AdminUser[] };
    expect(special.map((user) => [user.uid, user.fixed])).toEqual([["dev-boss", true], ["dev-listed", true], ["dev-anna", false]]);
    await setSpecial("boss", "dev-anna", false);
    expect(await menu("anna")).toBe(404);
  });

  it("refuses unknown accounts and those set in the configuration", async () => {
    for (const uid of ["dev-nobody-here", "../x", "dev-boss", "dev-listed"]) expect((await setSpecial("boss", uid, true)).status).toBe(404);
  });

  it("switches pages off for everyone and on again without losing anything", async () => {
    const create = (kind: string) => listsRoute.POST(request("boss", "POST", { kind, title: "x", template: "empty", locale: "da" }));
    const { id } = (await (await create("todo")).json()) as { id: string };
    const read = async () => (await listRoute.GET(request("boss"), { params: Promise.resolve({ id }) })).status;
    expect(await read()).toBe(200);
    expect(await (await setFeature("boss", "todo", false)).json()).toEqual({ features: { songs: true, shopping: true, todo: false } });
    expect(await menu("boss")).toEqual({ songs: true, shopping: true, todo: false, admin: true });
    expect([await read(), (await create("todo")).status, (await create("shopping")).status]).toEqual([404, 404, 201]);
    await setFeature("boss", "songs", false);
    expect((await songsRoute.GET(request("listed"))).status).toBe(404);
    await setFeature("boss", "todo", true);
    expect(await read()).toBe(200);
    expect((await setFeature("boss", "nope", false)).status).toBe(400);
  });
});
