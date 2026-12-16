import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ fetchMonthlyCosts: vi.fn() }));
vi.mock("@/lib/server/funding/costs", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/server/funding/costs")>()),
  fetchMonthlyCosts: mocks.fetchMonthlyCosts,
}));

import * as adminRoute from "@/app/api/admin/funding/route";
import * as fundingRoute from "@/app/api/funding/route";
import { setRepository } from "@/lib/repository";
import { MemoryRepository } from "@/lib/repository/memory";
import { resetFundingCache } from "@/lib/server/funding";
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

const thisMonth = new Date().toISOString().slice(0, 7);

beforeEach(() => {
  setRepository(new MemoryRepository());
  resetRateLimits();
  resetFundingCache();
  mocks.fetchMonthlyCosts.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("GET /api/funding", () => {
  it("shows no cost data (never a made-up number) when billing is not configured", async () => {
    const response = await fundingRoute.GET(req("GET"));
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body).toMatchObject({ source: "unavailable", totalCost: null, totalTips: 0 });
    expect(body.months).toHaveLength(12);
    expect(mocks.fetchMonthlyCosts).not.toHaveBeenCalled();
  });

  it("combines real billing costs with the tips the owner entered", async () => {
    vi.stubEnv("BILLING_EXPORT_TABLE", "p.d.t");
    mocks.fetchMonthlyCosts.mockResolvedValue({ currency: "DKK", byMonth: { [thisMonth]: 80 } });
    await new MemoryRepository().setTip(thisMonth, 1);
    const repo = new MemoryRepository();
    await repo.setTip(thisMonth, 120);
    setRepository(repo);

    const body = await (await fundingRoute.GET(req("GET"))).json();
    expect(body).toMatchObject({ source: "billing", totalCost: 80, totalTips: 120, comparable: true });
  });

  it("caches billing queries and falls back to 'unavailable' when billing fails", async () => {
    vi.stubEnv("BILLING_EXPORT_TABLE", "p.d.t");
    mocks.fetchMonthlyCosts.mockResolvedValue({ currency: "DKK", byMonth: {} });
    await fundingRoute.GET(req("GET"));
    await fundingRoute.GET(req("GET"));
    expect(mocks.fetchMonthlyCosts).toHaveBeenCalledTimes(1);

    resetFundingCache();
    mocks.fetchMonthlyCosts.mockRejectedValue(new Error("403"));
    const body = await (await fundingRoute.GET(req("GET"))).json();
    expect(body).toMatchObject({ source: "unavailable", totalCost: null });
    expect(JSON.stringify(body)).not.toContain("403");
  });

  it("serves labelled demo data only outside production", async () => {
    vi.stubEnv("FUNDING_DEMO", "1");
    expect((await (await fundingRoute.GET(req("GET"))).json()).source).toBe("demo");

    vi.stubEnv("NODE_ENV", "production");
    const prod = await (await fundingRoute.GET(req("GET"))).json();
    expect(prod.source).toBe("unavailable");
    expect(prod.totalCost).toBeNull();
  });

  it("is rate limited", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 62; i++) statuses.push((await fundingRoute.GET(req("GET"))).status);
    expect(statuses.at(-1)).toBe(429);
  });
});

describe("/api/admin/funding", () => {
  it("is closed to everyone until ADMIN_UIDS names them", async () => {
    expect((await adminRoute.GET(req("GET"))).status).toBe(401);
    expect((await adminRoute.GET(req("GET", undefined, alice))).status).toBe(403);
    expect((await adminRoute.PUT(req("PUT", { month: "2026-12", amount: 5 }, alice))).status).toBe(403);

    vi.stubEnv("ADMIN_UIDS", " dev-alice , someone-else ");
    expect((await adminRoute.GET(req("GET", undefined, alice))).status).toBe(200);
    expect((await adminRoute.GET(req("GET", undefined, bob))).status).toBe(403);
  });

  it("lets an admin record tips and shows them in the public total", async () => {
    vi.stubEnv("ADMIN_UIDS", "dev-alice");
    const saved = await adminRoute.PUT(req("PUT", { month: thisMonth, amount: 250.5 }, alice));
    expect(saved.status).toBe(200);
    expect((await saved.json()).tips[thisMonth]).toBe(250.5);
    expect((await (await fundingRoute.GET(req("GET"))).json()).totalTips).toBe(250.5);
  });

  it("validates month and amount", async () => {
    vi.stubEnv("ADMIN_UIDS", "dev-alice");
    for (const body of [
      { month: "2026-13", amount: 5 },
      { month: "december", amount: 5 },
      { month: "2026-12", amount: -1 },
      { month: "2026-12", amount: "lots" },
      { month: "2026-12" },
    ]) {
      expect((await adminRoute.PUT(req("PUT", body, alice))).status).toBe(400);
    }
  });
});
