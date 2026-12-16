import { describe, expect, it } from "vitest";
import { detectProjectId } from "./project";

describe("detectProjectId", () => {
  it("prefers explicit variables", () => {
    expect(detectProjectId({ FIREBASE_PROJECT_ID: "a", GOOGLE_CLOUD_PROJECT: "b" })).toBe("a");
    expect(detectProjectId({ GOOGLE_CLOUD_PROJECT: "b" })).toBe("b");
    expect(detectProjectId({ GCLOUD_PROJECT: "c" })).toBe("c");
  });

  it("falls back to the FIREBASE_CONFIG that App Hosting provides", () => {
    expect(detectProjectId({ FIREBASE_CONFIG: '{"projectId":"giveittomeplz","storageBucket":"x"}' })).toBe("giveittomeplz");
  });

  it("returns undefined when nothing usable is set", () => {
    expect(detectProjectId({})).toBeUndefined();
    expect(detectProjectId({ FIREBASE_CONFIG: "not json" })).toBeUndefined();
    expect(detectProjectId({ FIREBASE_CONFIG: '{"projectId":42}' })).toBeUndefined();
    expect(detectProjectId({ FIREBASE_CONFIG: "{}" })).toBeUndefined();
  });
});
