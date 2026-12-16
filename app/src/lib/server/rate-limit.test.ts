import { describe, expect, it } from "vitest";
import { clientKey, hit, resetRateLimits } from "./rate-limit";

describe("rate limiter", () => {
  it("allows up to the limit, then blocks until the window resets", () => {
    resetRateLimits();
    const t0 = 1_000_000;
    for (let i = 0; i < 3; i++) expect(hit("k", 3, 10_000, t0).ok).toBe(true);
    const blocked = hit("k", 3, 10_000, t0 + 1000);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(9);
    expect(hit("k", 3, 10_000, t0 + 10_001).ok).toBe(true);
  });

  it("counts keys separately", () => {
    resetRateLimits();
    expect(hit("a", 1, 1000, 0).ok).toBe(true);
    expect(hit("b", 1, 1000, 0).ok).toBe(true);
    expect(hit("a", 1, 1000, 1).ok).toBe(false);
  });
});

describe("clientKey", () => {
  const request = (xff?: string) => new Request("http://x", { headers: xff ? { "x-forwarded-for": xff } : {} });

  it("uses the entry appended by the trusted proxy, not a client-supplied one", () => {
    expect(clientKey(request("6.6.6.6, 203.0.113.9"))).toBe("203.0.113.9");
    expect(clientKey(request("203.0.113.9"))).toBe("203.0.113.9");
  });

  it("falls back when the header is missing", () => {
    expect(clientKey(request())).toBe("unknown");
  });
});
