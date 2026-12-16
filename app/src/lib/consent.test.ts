import { describe, expect, it } from "vitest";
import {
  analyticsCookieNames,
  CONSENT_MAX_AGE_DAYS,
  cookieDomains,
  parseConsent,
  serializeConsent,
} from "./consent";

const now = new Date("2026-12-16T12:00:00Z");

describe("consent storage", () => {
  it("round-trips a decision", () => {
    expect(parseConsent(serializeConsent(true, now), now)).toEqual({ version: 1, analytics: true, decidedAt: now.toISOString() });
    expect(parseConsent(serializeConsent(false, now), now)?.analytics).toBe(false);
  });

  it.each([null, undefined, "", "not json", "null", "42", "[]", "{}", '{"version":1,"analytics":"yes","decidedAt":"2026-12-16T12:00:00Z"}'])(
    "treats %j as undecided",
    (raw) => {
      expect(parseConsent(raw as string, now)).toBeNull();
    },
  );

  it("asks again when the purposes changed", () => {
    const old = JSON.stringify({ version: 0, analytics: true, decidedAt: now.toISOString() });
    expect(parseConsent(old, now)).toBeNull();
  });

  it("expires after a year and ignores dates in the future", () => {
    const stored = serializeConsent(true, now);
    const day = 24 * 60 * 60 * 1000;
    expect(parseConsent(stored, new Date(now.getTime() + (CONSENT_MAX_AGE_DAYS - 1) * day))).not.toBeNull();
    expect(parseConsent(stored, new Date(now.getTime() + (CONSENT_MAX_AGE_DAYS + 1) * day))).toBeNull();
    expect(parseConsent(stored, new Date(now.getTime() - day))).toBeNull();
    expect(parseConsent(JSON.stringify({ version: 1, analytics: true, decidedAt: "garbage" }), now)).toBeNull();
  });
});

describe("analyticsCookieNames", () => {
  it("finds only Google Analytics cookies", () => {
    expect(analyticsCookieNames("theme=dark; _ga=GA1.1.123; _ga_ABC123=GS1.1; session=x; _gid=GA1; _gat_gtag_UA_1=1")).toEqual([
      "_ga",
      "_ga_ABC123",
      "_gid",
      "_gat_gtag_UA_1",
    ]);
    expect(analyticsCookieNames("")).toEqual([]);
    expect(analyticsCookieNames("garage=1; other=2")).toEqual([]);
  });
});

describe("cookieDomains", () => {
  it("lists the host and its parent domains", () => {
    expect(cookieDomains("www.giveittomeplz.dk")).toEqual(["www.giveittomeplz.dk", "giveittomeplz.dk"]);
    expect(cookieDomains("giveittomeplz.dk")).toEqual(["giveittomeplz.dk"]);
    expect(cookieDomains("localhost")).toEqual(["localhost"]);
    expect(cookieDomains("127.0.0.1")).toEqual(["127.0.0.1"]);
  });
});
