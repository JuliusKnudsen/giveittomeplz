import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Todo } from "@/lib/todos";
import * as otherRoute from "./other/route";
import * as todosRoute from "./todos/route";
import * as todoRoute from "./todos/[id]/route";

const request = (method: string, name?: string, body?: unknown) =>
  new Request("http://localhost/api/todos", {
    method,
    headers: name ? { authorization: `Bearer dev:${name}` } : {},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const at = (id: string) => ({ params: Promise.resolve({ id }) });
const list = async (name: string) => ((await (await todosRoute.GET(request("GET", name))).json()) as { todos: Todo[] }).todos;

describe("private todos", () => {
  beforeEach(() => {
    process.env.AUTH_MODE = "dev";
    process.env.SPECIAL_UIDS = "dev-one,dev-two";
  });
  afterEach(() => {
    delete process.env.SPECIAL_UIDS;
    delete process.env.OTHER_VISIBILITY;
  });

  it("looks like a missing page to everyone but special users", async () => {
    for (const name of [undefined, "someone"]) {
      expect((await todosRoute.GET(request("GET", name))).status).toBe(404);
      expect((await todosRoute.POST(request("POST", name, { texts: ["x"] }))).status).toBe(404);
      expect((await todoRoute.PATCH(request("PATCH", name, { done: true }), at("abcdefghij"))).status).toBe(404);
      expect((await todoRoute.DELETE(request("DELETE", name), at("abcdefghij"))).status).toBe(404);
    }
  });

  it("adds, checks off, undoes and deletes, for that user only", async () => {
    expect((await todosRoute.POST(request("POST", "one", { texts: ["Første", " Anden "] }))).status).toBe(201);
    const [first, second] = await list("one");
    expect([first.text, second.text, first.doneAt]).toEqual(["Første", "Anden", null]);
    expect(await list("two")).toEqual([]);

    // Another special user cannot touch it, even with the id.
    expect((await todoRoute.PATCH(request("PATCH", "two", { done: true }), at(first.id))).status).toBe(404);
    await todoRoute.DELETE(request("DELETE", "two"), at(first.id));
    expect(await list("one")).toHaveLength(2);

    expect((await todoRoute.PATCH(request("PATCH", "one", { done: true }), at(first.id))).status).toBe(200);
    expect((await list("one"))[0].doneAt).not.toBeNull();
    await todoRoute.PATCH(request("PATCH", "one", { done: false }), at(first.id));
    expect((await list("one"))[0].doneAt).toBeNull();
    expect((await todoRoute.DELETE(request("DELETE", "one"), at(first.id))).status).toBe(204);
    expect((await list("one")).map((todo) => todo.text)).toEqual(["Anden"]);
  });

  it("refuses empty, too long and too many todos", async () => {
    for (const texts of [[], [" "], ["x".repeat(301)], Array(51).fill("x")]) {
      expect((await todosRoute.POST(request("POST", "two", { texts }))).status).toBe(400);
    }
    for (let i = 0; i < 10; i++) expect((await todosRoute.POST(request("POST", "two", { texts: Array(50).fill("x") }))).status).toBe(201);
    expect((await todosRoute.POST(request("POST", "two", { texts: ["x"] }))).status).toBe(409);
  });

  it("tells the menu who is special, also when the songs are open to all", async () => {
    process.env.OTHER_VISIBILITY = "everyone";
    expect(await (await otherRoute.GET(request("GET", "one"))).json()).toEqual({ ownerOnly: false, special: true });
    expect(await (await otherRoute.GET(request("GET", "someone"))).json()).toEqual({ ownerOnly: false, special: false });
  });
});
