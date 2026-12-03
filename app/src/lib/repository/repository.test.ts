import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashSecret } from "../ids";
import { MemoryRepository } from "./memory";
import type { Repository } from "./types";

const listInput = { title: "Birthday", description: "", occasionDate: null, visibility: "unlisted" as const };
const wishInput = { title: "Book", url: null, imageUrl: null, price: null, note: "" };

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
