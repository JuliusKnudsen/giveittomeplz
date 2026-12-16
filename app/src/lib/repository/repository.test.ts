import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashSecret } from "../ids";
import { MemoryRepository } from "./memory";
import type { Repository } from "./types";

const listInput = { title: "Birthday", description: "", occasionDate: null, visibility: "unlisted" as const };
const wishInput = {
  title: "Book",
  url: null,
  imageUrl: null,
  price: null,
  note: "",
  priority: "normal" as const,
  autoPrice: false,
};

/** Behaviour every Repository implementation must satisfy. */
function repositoryContract(name: string, create: () => Promise<Repository> | Repository, cleanup?: () => Promise<void>) {
  describe(`${name} repository`, () => {
    let repo: Repository;
    beforeAll(async () => {
      repo = await create();
    });
    afterAll(async () => {
      await cleanup?.();
    });

    it("creates, reads, updates and lists lists by owner", async () => {
      const owner = `owner-${Math.random()}`;
      const list = await repo.createList(owner, listInput);
      expect(await repo.getList(list.id)).toMatchObject({ id: list.id, ownerId: owner, title: "Birthday" });

      const updated = await repo.updateList(list.id, { title: "Renamed", visibility: "private" });
      expect(updated).toMatchObject({ title: "Renamed", visibility: "private" });

      expect((await repo.listListsByOwner(owner)).map((l) => l.id)).toEqual([list.id]);
      expect(await repo.listListsByOwner("someone-else")).toEqual([]);
      expect(await repo.getList("missing12345")).toBeNull();
      expect(await repo.updateList("missing12345", { title: "x" })).toBeNull();
    });

    it("adds, orders, updates and deletes wishes", async () => {
      const list = await repo.createList("o", listInput);
      const first = await repo.addWish(list.id, { ...wishInput, title: "First" });
      await new Promise((resolve) => setTimeout(resolve, 3));
      const second = await repo.addWish(list.id, { ...wishInput, title: "Second", price: 99 });
      expect((await repo.listWishes(list.id)).map((w) => w.title)).toEqual(["First", "Second"]);

      const updated = await repo.updateWish(list.id, first!.id, { title: "Changed", price: 5 });
      expect(updated).toMatchObject({ title: "Changed", price: 5 });
      expect(await repo.deleteWish(list.id, second!.id)).toBe(true);
      expect(await repo.deleteWish(list.id, second!.id)).toBe(false);
      expect(await repo.addWish("missing12345", wishInput)).toBeNull();
    });

    it("deletes a list together with its wishes", async () => {
      const list = await repo.createList("o", listInput);
      await repo.addWish(list.id, wishInput);
      expect(await repo.deleteList(list.id)).toBe(true);
      expect(await repo.getList(list.id)).toBeNull();
      expect(await repo.listWishes(list.id)).toEqual([]);
      expect(await repo.deleteList(list.id)).toBe(false);
    });

    it("lets exactly one concurrent caller reserve a wish", async () => {
      const list = await repo.createList("o", listInput);
      const wish = (await repo.addWish(list.id, wishInput))!;

      const results = await Promise.all(
        Array.from({ length: 8 }, (_, i) =>
          repo.reserveWish(list.id, wish.id, { reservedBy: `user-${i}`, tokenHash: hashSecret(`t${i}`) }),
        ),
      );
      expect(results.filter((r) => r === "ok")).toHaveLength(1);
      expect(results.filter((r) => r === "already_reserved")).toHaveLength(7);
      expect((await repo.getWish(list.id, wish.id))?.reservation).not.toBeNull();
    });

    it("cancels a reservation only with the right secret", async () => {
      const list = await repo.createList("o", listInput);
      const wish = (await repo.addWish(list.id, wishInput))!;
      expect(await repo.cancelReservation(list.id, wish.id, "s")).toBe("not_reserved");

      await repo.reserveWish(list.id, wish.id, { reservedBy: null, tokenHash: hashSecret("right") });
      expect(await repo.cancelReservation(list.id, wish.id, "wrong")).toBe("forbidden");
      expect((await repo.getWish(list.id, wish.id))?.reservation).not.toBeNull();

      expect(await repo.cancelReservation(list.id, wish.id, "right")).toBe("ok");
      expect((await repo.getWish(list.id, wish.id))?.reservation).toBeNull();
      expect(await repo.reserveWish(list.id, wish.id, { reservedBy: "x", tokenHash: hashSecret("n") })).toBe("ok");
      expect(await repo.reserveWish(list.id, "missing12345", { reservedBy: null, tokenHash: "h" })).toBe("not_found");
    });

    it("stores priority and records where a price came from", async () => {
      const list = await repo.createList("o", listInput);
      const manual = (await repo.addWish(list.id, { ...wishInput, price: 100 }))!;
      expect(manual).toMatchObject({ priority: "normal", autoPrice: false });
      expect(manual.priceInfo).toMatchObject({ source: "manual", store: null });

      const none = (await repo.addWish(list.id, wishInput))!;
      expect(none.priceInfo).toBeNull();

      const star = await repo.updateWish(list.id, none.id, { priority: "high", autoPrice: true });
      expect(star).toMatchObject({ priority: "high", autoPrice: true, priceInfo: null });

      const checkedAt = new Date().toISOString();
      const auto = await repo.updateWish(list.id, none.id, {
        price: 899,
        priceInfo: { source: "search", store: "Elgiganten", sourceUrl: "https://example.com/p", checkedAt },
      });
      expect(auto).toMatchObject({ price: 899, priceInfo: { source: "search", store: "Elgiganten", checkedAt } });

      // Editing the price by hand replaces the automatic source; clearing it removes the info.
      expect((await repo.updateWish(list.id, none.id, { price: 750 }))?.priceInfo?.source).toBe("manual");
      expect((await repo.updateWish(list.id, none.id, { price: null }))?.priceInfo).toBeNull();
      // Unrelated edits keep the price info, even when a form re-sends the unchanged price.
      const kept = await repo.updateWish(list.id, manual.id, { note: "blue", price: 100 });
      expect(kept?.priceInfo?.source).toBe("manual");
      const auto2 = await repo.updateWish(list.id, manual.id, {
        price: 80,
        priceInfo: { source: "link", store: "shop.dk", sourceUrl: "https://shop.dk/p", checkedAt },
      });
      expect(auto2?.priceInfo?.source).toBe("link");
      expect((await repo.updateWish(list.id, manual.id, { price: 80, title: "Renamed" }))?.priceInfo?.source).toBe("link");
    });

    it("lists only public lists of an owner", async () => {
      const owner = `owner-${Math.random()}`;
      const hidden = await repo.createList(owner, listInput);
      const shown = await repo.createList(owner, { ...listInput, title: "Public", visibility: "public" });
      await repo.createList(owner, { ...listInput, title: "Secret", visibility: "private" });
      await repo.createList("someone-else", { ...listInput, visibility: "public" });

      const result = await repo.listPublicListsByOwner(owner);
      expect(result.map((l) => l.id)).toEqual([shown.id]);
      expect(result.map((l) => l.id)).not.toContain(hidden.id);
    });

    it("manages opt-in profiles and finds them by name", async () => {
      const tag = Math.random().toString(36).slice(2, 8);
      const soren = `uid-soren-${tag}`;
      const anna = `uid-anna-${tag}`;
      await repo.upsertProfile(soren, `Søren${tag} Hansen`);
      const created = await repo.upsertProfile(anna, `Anna ${tag}Lindqvist`);
      expect(await repo.getProfile(anna)).toMatchObject({ id: anna, displayName: `Anna ${tag}Lindqvist` });

      // Prefix of the full name, case-insensitive, with Danish letters.
      expect((await repo.searchProfiles(`SØREN${tag}`, 10)).map((p) => p.id)).toEqual([soren]);
      expect((await repo.searchProfiles(`søren${tag} han`, 10)).map((p) => p.id)).toEqual([soren]);
      // Any word of the name matches by its start (surname too), but a mid-word fragment does not.
      expect((await repo.searchProfiles(`${tag}lindqvist`, 10)).map((p) => p.id)).toEqual([anna]);
      expect((await repo.searchProfiles(`${tag}lindq`, 10)).map((p) => p.id)).toEqual([anna]);
      expect(await repo.searchProfiles("indqvist", 10)).toEqual([]);
      expect(await repo.searchProfiles("   ", 10)).toEqual([]);

      // Renaming keeps the original creation time and updates search.
      const renamed = await repo.upsertProfile(anna, `Annika ${tag}`);
      expect(renamed.createdAt).toBe(created.createdAt);
      expect(await repo.searchProfiles(`${tag}lindqvist`, 10)).toEqual([]);
      expect((await repo.searchProfiles(`annika ${tag}`, 10)).map((p) => p.id)).toEqual([anna]);

      // Opting out removes the profile from search.
      expect(await repo.deleteProfile(anna)).toBe(true);
      expect(await repo.deleteProfile(anna)).toBe(false);
      expect(await repo.getProfile(anna)).toBeNull();
      expect(await repo.searchProfiles(`annika ${tag}`, 10)).toEqual([]);
    });

    it("sorts search results by name and honours the limit", async () => {
      const tag = Math.random().toString(36).slice(2, 8);
      for (const name of ["Cecilie", "Anders", "Bo"]) await repo.upsertProfile(`uid-${name}-${tag}`, `${name} ${tag}`);
      expect((await repo.searchProfiles(tag, 10)).map((p) => p.displayName)).toEqual([
        `Anders ${tag}`,
        `Bo ${tag}`,
        `Cecilie ${tag}`,
      ]);
      expect(await repo.searchProfiles(tag, 2)).toHaveLength(2);
    });

    it("stores tips per month", async () => {
      const month = `2099-${String(Math.floor(Math.random() * 12) + 1).padStart(2, "0")}`;
      await repo.setTip(month, 125);
      expect((await repo.getTips())[month]).toBe(125);
      await repo.setTip(month, 200);
      expect((await repo.getTips())[month]).toBe(200);
    });
  });
}

repositoryContract("memory", () => new MemoryRepository());

// Runs against the Firestore emulator: `npm run test:emulator`.
if (process.env.FIRESTORE_EMULATOR_HOST) {
  repositoryContract("firestore", async () => {
    process.env.GOOGLE_CLOUD_PROJECT ??= "demo-giveittomeplz";
    const [{ adminFirestore }, { FirestoreRepository }] = await Promise.all([
      import("../server/firebase-admin"),
      import("./firestore"),
    ]);
    return new FirestoreRepository(adminFirestore());
  });
}
