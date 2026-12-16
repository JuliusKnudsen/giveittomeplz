import { afterEach, describe, expect, it, vi } from "vitest";
import { buildCostQuery, CostsUnavailableError, fetchMonthlyCosts } from "./costs";
import { buildFunding, demoCosts, monthWindow } from "./status";

describe("monthWindow", () => {
  it("lists the last 12 months oldest first, crossing year boundaries", () => {
    const months = monthWindow(new Date("2026-02-15T12:00:00Z"));
    expect(months).toHaveLength(12);
    expect(months[0]).toBe("2025-03");
    expect(months.at(-1)).toBe("2026-02");
  });

  it("handles December and a custom length", () => {
    expect(monthWindow(new Date("2026-12-31T23:59:59Z"), 3)).toEqual(["2026-10", "2026-11", "2026-12"]);
  });
});

describe("buildFunding", () => {
  const now = new Date("2026-12-16T10:00:00Z");

  it("totals costs and tips over the window and ignores older months", () => {
    const status = buildFunding(
      { currency: "DKK", byMonth: { "2026-12": 40.256, "2026-11": 59.754, "2020-01": 9999 } },
      { "2026-12": 25, "2026-10": 100, "2019-01": 5000 },
      now,
      "billing",
    );
    expect(status.totalCost).toBe(100.01);
    expect(status.totalTips).toBe(125);
    expect(status.comparable).toBe(true);
    expect(status.months.at(-1)).toEqual({ month: "2026-12", cost: 40.26, tips: 25 });
    expect(status.months.find((m) => m.month === "2026-10")).toMatchObject({ cost: 0, tips: 100 });
  });

  it("reports unknown costs as null, never as zero", () => {
    const status = buildFunding(null, { "2026-12": 50 }, now, "unavailable");
    expect(status.totalCost).toBeNull();
    expect(status.months.every((m) => m.cost === null)).toBe(true);
    expect(status.totalTips).toBe(50);
  });

  it("flags currencies that cannot be compared", () => {
    const status = buildFunding({ currency: "EUR", byMonth: { "2026-12": 10 } }, {}, now, "billing");
    expect(status).toMatchObject({ comparable: false, costCurrency: "EUR" });
  });

  it("produces plausible demo data", () => {
    const costs = demoCosts(now);
    expect(Object.keys(costs.byMonth)).toHaveLength(12);
    expect(Object.values(costs.byMonth).every((v) => v > 0)).toBe(true);
  });
});

describe("buildCostQuery", () => {
  it("accepts a normal table and rejects anything that could inject SQL", () => {
    expect(buildCostQuery("my-proj.billing.gcp_billing_export_v1_ABC123")).toContain("`my-proj.billing.gcp_billing_export_v1_ABC123`");
    for (const bad of ["a.b", "a.b.c.d", "a.b.c`; DROP TABLE x; --", "a b.c.d", "", "a.b.c d"]) {
      expect(() => buildCostQuery(bad)).toThrow(CostsUnavailableError);
    }
  });
});

describe("fetchMonthlyCosts", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    delete process.env.BILLING_EXPORT_TABLE;
    delete process.env.GOOGLE_CLOUD_PROJECT;
    delete process.env.FUNDING_COST_PROJECT;
  });

  const configure = () => {
    process.env.BILLING_EXPORT_TABLE = "bill-proj.billing.gcp_billing_export_v1_X";
    process.env.GOOGLE_CLOUD_PROJECT = "wish-app";
  };
  const token = async () => "tok";
  const reply = (rows: (string | null)[][], extra: object = {}) =>
    new Response(JSON.stringify({ jobComplete: true, rows: rows.map((r) => ({ f: r.map((v) => ({ v })) })), ...extra }));

  it("sends a parameterised, cost-capped query as the app's service account and parses the rows", async () => {
    configure();
    const fetchMock = vi.fn().mockResolvedValue(
      reply([
        ["202611", "DKK", "59.5"],
        ["202612", "DKK", "41.25"],
        ["202612", "EUR", "0.5"],
      ]),
    );
    const costs = await fetchMonthlyCosts("2026-01", { fetchImpl: fetchMock, token });
    expect(costs).toEqual({ currency: "DKK", byMonth: { "2026-11": 59.5, "2026-12": 41.25 } });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://bigquery.googleapis.com/bigquery/v2/projects/bill-proj/queries");
    expect(init.headers.authorization).toBe("Bearer tok");
    const body = JSON.parse(init.body);
    expect(body.query).not.toContain("wish-app");
    expect(body.queryParameters).toEqual([
      { name: "project", parameterType: { type: "STRING" }, parameterValue: { value: "wish-app" } },
      { name: "fromMonth", parameterType: { type: "STRING" }, parameterValue: { value: "202601" } },
    ]);
    expect(Number(body.maximumBytesBilled)).toBeGreaterThan(0);
  });

  it("clamps negative net costs (credits) to zero and skips malformed rows", async () => {
    configure();
    const fetchMock = vi.fn().mockResolvedValue(reply([["202612", "DKK", "-3.2"], [null, "DKK", "5"], ["202611", "DKK", "abc"]]));
    expect((await fetchMonthlyCosts("2026-01", { fetchImpl: fetchMock, token })).byMonth).toEqual({ "2026-12": 0 });
  });

  it("returns an empty result when there are no rows yet", async () => {
    configure();
    expect(await fetchMonthlyCosts("2026-01", { fetchImpl: vi.fn().mockResolvedValue(reply([])), token })).toEqual({ currency: "DKK", byMonth: {} });
  });

  it("fails clearly when unconfigured, denied, slow or unreachable", async () => {
    await expect(fetchMonthlyCosts("2026-01", { fetchImpl: vi.fn(), token })).rejects.toThrow(/BILLING_EXPORT_TABLE/);
    configure();
    await expect(fetchMonthlyCosts("2026-01", { fetchImpl: vi.fn().mockResolvedValue(new Response("no", { status: 403 })), token })).rejects.toThrow(/403/);
    await expect(
      fetchMonthlyCosts("2026-01", { fetchImpl: vi.fn().mockResolvedValue(new Response(JSON.stringify({ jobComplete: false }))), token }),
    ).rejects.toThrow(/did not finish/);
    await expect(fetchMonthlyCosts("2026-01", { fetchImpl: vi.fn().mockRejectedValue(new Error("down")), token })).rejects.toBeInstanceOf(CostsUnavailableError);
    delete process.env.GOOGLE_CLOUD_PROJECT;
    // The Firebase emulator runner sets its own project variables, so clear every source.
    for (const name of ["GCLOUD_PROJECT", "FIREBASE_PROJECT_ID", "FIREBASE_CONFIG"]) vi.stubEnv(name, "");
    await expect(fetchMonthlyCosts("2026-01", { fetchImpl: vi.fn(), token })).rejects.toThrow(/project id/);
  });
});
