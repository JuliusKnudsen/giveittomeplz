import { describe, expect, it } from "vitest";
import { readCookie, resolveLocale } from "./config";
import { createTranslator } from "./translate";

describe("resolveLocale", () => {
  it("prefers an explicit cookie over the browser language", () => {
    expect(resolveLocale("en", "da-DK,da;q=0.9")).toBe("en");
    expect(resolveLocale("da", "en-US,en;q=0.9")).toBe("da");
  });

  it("falls back to the browser language, then Danish", () => {
    expect(resolveLocale(undefined, "da-DK,da;q=0.9")).toBe("da");
    expect(resolveLocale(undefined, "de-DE,de;q=0.9")).toBe("en");
    expect(resolveLocale(undefined, null)).toBe("da");
    expect(resolveLocale("fr", undefined)).toBe("da");
  });
});

describe("readCookie", () => {
  it("finds a cookie among others", () => {
    expect(readCookie("a=1; locale=en; b=2", "locale")).toBe("en");
    expect(readCookie(null, "locale")).toBeUndefined();
  });
});

describe("createTranslator", () => {
  it("interpolates params and renders rich placeholders", () => {
    const messages = { "common.x": "Hi {name}!", "common.y": "See {link} now" };
    const { t, rich } = createTranslator("en", messages);
    expect(t("common.x" as never, { name: "Ann" })).toBe("Hi Ann!");
    expect(rich("common.y" as never, { link: "LINK" })).toEqual(["See ", expect.anything(), " now"]);
  });

  it("returns the key when a message is missing", () => {
    expect(createTranslator("da", {}).t("common.loading")).toBe("common.loading");
  });
});
