import { beforeEach, describe, expect, it } from "vitest";
import * as listsRoute from "@/app/api/lists/route";
import * as listRoute from "@/app/api/lists/[id]/route";
import * as refreshRoute from "@/app/api/lists/[id]/refresh-prices/route";
import { setRepository } from "@/lib/repository";
import { MemoryRepository } from "@/lib/repository/memory";
import { resetRateLimits } from "@/lib/server/rate-limit";
import { resetRefreshState } from "@/lib/server/lookup/refresh";

process.env.AUTH_MODE = "dev";
const alice = { authorization: "Bearer dev:alice" };

const req = (method: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api", {
    method,
    headers: { "content-type": "application/json", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

beforeEach(() => {
  setRepository(new MemoryRepository());
  resetRateLimits();
  resetRefreshState();
});

describe("POST /api/lists/[id]/refresh-prices", () => {
  it("is public, does nothing when no price is due, and hides private or missing lists", async () => {
    const listId = (await (await listsRoute.POST(req("POST", { title: "L" }, alice))).json()).list.id as string;

    const open = await refreshRoute.POST(req("POST"), ctx(listId));
    expect(open.status).toBe(200);
    expect(await open.json()).toEqual({ updated: 0 });

    await listRoute.PATCH(req("PATCH", { visibility: "private" }, alice), ctx(listId));
    expect((await refreshRoute.POST(req("POST"), ctx(listId))).status).toBe(404);
    expect((await refreshRoute.POST(req("POST"), ctx("doesnotexist1"))).status).toBe(404);
    expect((await refreshRoute.POST(req("POST"), ctx("bad id!"))).status).toBe(404);
  });

  it("limits how often one caller can trigger refreshes", async () => {
    const listId = (await (await listsRoute.POST(req("POST", { title: "L" }, alice))).json()).list.id as string;
    const statuses: number[] = [];
    for (let i = 0; i < 13; i++) statuses.push((await refreshRoute.POST(req("POST"), ctx(listId))).status);
    expect(statuses.slice(0, 12).every((s) => s === 200)).toBe(true);
    expect(statuses[12]).toBe(429);
  });
});
