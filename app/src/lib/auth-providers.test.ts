import { describe, expect, it } from "vitest";
import { parseEnabledProviders } from "./auth-providers";

describe("parseEnabledProviders", () => {
  it("shows every provider when the setting is missing or blank", () => {
    expect(parseEnabledProviders(undefined)).toEqual(["google", "microsoft", "github"]);
    expect(parseEnabledProviders(null)).toEqual(["google", "microsoft", "github"]);
    expect(parseEnabledProviders("")).toEqual(["google", "microsoft", "github"]);
    expect(parseEnabledProviders("   ")).toEqual(["google", "microsoft", "github"]);
  });

  it("limits the buttons to the listed providers, in a stable order", () => {
    expect(parseEnabledProviders("google")).toEqual(["google"]);
    expect(parseEnabledProviders("github, Google")).toEqual(["google", "github"]);
    expect(parseEnabledProviders("microsoft,microsoft")).toEqual(["microsoft"]);
  });

  it("ignores unknown names, and 'none' means email only", () => {
    expect(parseEnabledProviders("facebook,google")).toEqual(["google"]);
    expect(parseEnabledProviders("none")).toEqual([]);
    expect(parseEnabledProviders("facebook")).toEqual([]);
  });
});
