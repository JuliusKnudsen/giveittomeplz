import { describe, expect, it } from "vitest";
import { authErrorMessage, isCancelled, isMfaRequired, normalizeTotpCode } from "./auth-errors";

describe("auth error handling", () => {
  it("recognises the MFA challenge error", () => {
    expect(isMfaRequired({ code: "auth/multi-factor-auth-required" })).toBe(true);
    expect(isMfaRequired({ code: "auth/invalid-credential" })).toBe(false);
    expect(isMfaRequired(null)).toBe(false);
    expect(isMfaRequired(new Error("boom"))).toBe(false);
  });

  it("treats closing the popup as a silent cancel", () => {
    expect(isCancelled({ code: "auth/popup-closed-by-user" })).toBe(true);
    expect(isCancelled({ code: "auth/cancelled-popup-request" })).toBe(true);
    expect(isCancelled({ code: "auth/popup-blocked" })).toBe(false);
  });

  it("maps known codes to Danish messages and falls back otherwise", () => {
    expect(authErrorMessage({ code: "auth/account-exists-with-different-credential" })).toContain("anden loginmetode");
    expect(authErrorMessage({ code: "auth/invalid-verification-code" })).toContain("Koden er forkert");
    expect(authErrorMessage({ code: "auth/unverified-email" })).toContain("Bekræft din e-mail");
    expect(authErrorMessage({ code: "auth/something-new" })).toBe("Kunne ikke logge ind. Prøv igen.");
    expect(authErrorMessage(undefined, "custom")).toBe("custom");
  });
});

describe("normalizeTotpCode", () => {
  it("accepts 6 digits, with or without spaces", () => {
    expect(normalizeTotpCode("123456")).toBe("123456");
    expect(normalizeTotpCode(" 123 456 ")).toBe("123456");
  });

  it.each(["12345", "1234567", "12345a", "", "abc def"])("rejects %j", (input) => {
    expect(normalizeTotpCode(input)).toBeNull();
  });
});
