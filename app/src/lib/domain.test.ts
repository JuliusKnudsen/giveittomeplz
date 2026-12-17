import { describe, expect, it } from "vitest";
import { listInputSchema, reserveInputSchema, toOwnerWish, toPublicWish, wishInputSchema } from "./domain";
import { hashSecret, isValidId, newId, newSecret, secretMatches } from "./ids";
import type { Wish } from "./domain";

describe("wishInputSchema", () => {
  it("accepts a minimal wish and normalises optional fields", () => {
    const wish = wishInputSchema.parse({ title: "  Lego set  " });
    expect(wish).toEqual({
      title: "Lego set",
      url: null,
      imageUrl: null,
      price: null,
      note: "",
      priority: "normal",
      autoPrice: false,
    });
  });

  it("accepts the extra-want priority and rejects unknown ones", () => {
    expect(wishInputSchema.parse({ title: "x", priority: "high" }).priority).toBe("high");
    expect(wishInputSchema.safeParse({ title: "x", priority: "urgent" }).success).toBe(false);
  });

  it("does not let clients set price metadata", () => {
    const parsed = wishInputSchema.parse({
      title: "x",
      priceInfo: { source: "search", store: "Fake", sourceUrl: null, checkedAt: "" },
    });
    expect(parsed).not.toHaveProperty("priceInfo");
  });

  it("treats empty url strings as no url", () => {
    expect(wishInputSchema.parse({ title: "x", url: "" }).url).toBeNull();
  });

  it.each(["javascript:alert(1)", "data:text/html,hi", "ftp://example.com", "not a url"])(
    "rejects non-http url %s",
    (url) => {
      expect(wishInputSchema.safeParse({ title: "x", url }).success).toBe(false);
      expect(wishInputSchema.safeParse({ title: "x", imageUrl: url }).success).toBe(false);
    },
  );

  it("rejects empty titles and negative prices", () => {
    expect(wishInputSchema.safeParse({ title: "   " }).success).toBe(false);
    expect(wishInputSchema.safeParse({ title: "x", price: -1 }).success).toBe(false);
  });
});

describe("listInputSchema", () => {
  it("applies defaults", () => {
    expect(listInputSchema.parse({ title: "Birthday" })).toEqual({
      title: "Birthday",
      description: "",
      occasionDate: null,
      visibility: "unlisted",
    });
  });

  it("validates dates and visibility", () => {
    expect(listInputSchema.safeParse({ title: "x", occasionDate: "2026-02-30" }).success).toBe(false);
    expect(listInputSchema.safeParse({ title: "x", visibility: "everyone" }).success).toBe(false);
    expect(listInputSchema.parse({ title: "x", visibility: "public" }).visibility).toBe("public");
  });
});

describe("reserveInputSchema", () => {
  it("treats a blank name as anonymous", () => {
    expect(reserveInputSchema.parse({ name: "  " }).name).toBeNull();
    expect(reserveInputSchema.parse({}).name).toBeNull();
  });
});

describe("wish projections", () => {
  const wish: Wish = {
    id: "wish1234",
    listId: "list1234",
    title: "Book",
    url: null,
    imageUrl: null,
    price: null,
    note: "",
    priority: "normal",
    autoPrice: false,
    priceInfo: null,
    siteCheck: null,
    position: 1,
    createdAt: "",
    updatedAt: "",
    reservation: { reservedBy: "Anna", tokenHash: "secret-hash", reservedAt: "" },
  };

  it("never exposes reservation data to the owner", () => {
    const owner = toOwnerWish(wish);
    expect(owner).not.toHaveProperty("reservation");
    expect(JSON.stringify(owner)).not.toContain("Anna");
    expect(JSON.stringify(owner)).not.toContain("secret-hash");
  });

  it("never exposes the token hash to visitors", () => {
    const visitor = toPublicWish(wish);
    expect(visitor).toMatchObject({ reserved: true, reservedBy: "Anna" });
    expect(JSON.stringify(visitor)).not.toContain("secret-hash");
  });
});

describe("ids and secrets", () => {
  it("generates valid ids and rejects path-like input", () => {
    expect(isValidId(newId())).toBe(true);
    expect(isValidId("../etc")).toBe(false);
    expect(isValidId("a/b/c/d/e/f/g/h")).toBe(false);
    expect(isValidId("")).toBe(false);
  });

  it("matches secrets by hash", () => {
    const secret = newSecret();
    expect(secretMatches(secret, hashSecret(secret))).toBe(true);
    expect(secretMatches("other", hashSecret(secret))).toBe(false);
  });
});
