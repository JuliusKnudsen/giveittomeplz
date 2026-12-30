import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashSecret } from "../ids";
import { MemoryRepository } from "./memory";
import { withShoppingDefaults } from "./shared";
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

    it("saves lists per user with the same rules as visitors", async () => {
      const owner = `owner-${Math.random()}`;
      const fan = `fan-${Math.random()}`;
      const shown = await repo.createList(owner, { ...listInput, title: "Shown", visibility: "public" });
      const hidden = await repo.createList(owner, { ...listInput, title: "Hidden", visibility: "private" });
      await repo.addWish(shown.id, wishInput);
      const wish = (await repo.addWish(shown.id, wishInput))!;
      await repo.reserveWish(shown.id, wish.id, { reservedBy: "Secret Santa", tokenHash: hashSecret("t") });

      expect(await repo.saveList(owner, shown.id)).toBe("own_list");
      expect(await repo.saveList(fan, hidden.id)).toBe("not_found");
      expect(await repo.saveList(fan, "missing12345")).toBe("not_found");
      expect(await repo.isListSaved(fan, shown.id)).toBe(false);

      expect(await repo.saveList(fan, shown.id)).toBe("ok");
      expect(await repo.saveList(fan, shown.id)).toBe("ok");
      expect(await repo.isListSaved(fan, shown.id)).toBe(true);
      expect(await repo.isListSaved(owner, shown.id)).toBe(false);

      const saved = await repo.listSavedLists(fan);
      expect(saved).toHaveLength(1);
      expect(saved[0]).toMatchObject({ id: shown.id, title: "Shown", ownerName: null, occasionDate: null, wishCount: 2 });
      expect(JSON.stringify(saved)).not.toMatch(/Secret Santa|tokenHash|reserv/i);

      // Only owners who opted in to a profile are named.
      await repo.upsertProfile(owner, "Olga Owner");
      expect((await repo.listSavedLists(fan))[0].ownerName).toBe("Olga Owner");
      expect(await repo.deleteProfile(owner)).toBe(true);

      expect(await repo.unsaveList(fan, shown.id)).toBe(true);
      expect(await repo.unsaveList(fan, shown.id)).toBe(false);
      expect(await repo.listSavedLists(fan)).toEqual([]);
      expect(await repo.listSavedLists("nobody")).toEqual([]);
    });

    it("keeps each user's own song texts apart", async () => {
      const [mine, theirs] = [`singer-${Math.random()}`, `singer-${Math.random()}`];
      await repo.setSongText(mine, "song-a", "First");
      await repo.setSongText(mine, "song-a", "Second\n\nverse");
      await repo.setSongText(mine, "song-b", "Other");
      expect(await repo.getSongTexts(mine)).toEqual({ "song-a": "Second\n\nverse", "song-b": "Other" });
      expect(await repo.getSongTexts(theirs)).toEqual({});
      await repo.setSongText(mine, "song-a", null);
      expect(await repo.getSongTexts(mine)).toEqual({ "song-b": "Other" });
    });

    it("shares shopping lists without losing changes made at the same time", async () => {
      const [owner, friend] = [`shop-${Math.random()}`, `shop-${Math.random()}`];
      const { id, version } = await repo.createShoppingList(owner, { kind: "shopping", title: "Uge 1", entries: [], link: "edit" });
      const entry = (n: number) => ({ id: `entry-${n}`, kind: "item" as const, text: `${n}`, categoryId: null, doneAt: null });
      await Promise.all([1, 2, 3, 4].map((n) => repo.changeShoppingList(id, (entries) => [...entries, entry(n)])));
      const list = await repo.getShoppingList(id);
      expect(list?.entries.map((e) => e.text).sort()).toEqual(["1", "2", "3", "4"]);
      expect(list?.version).toBe(version + 4);
      expect(await repo.changeShoppingList(id, (entries) => entries)).toMatchObject({ version: version + 4 });
      expect(await repo.changeShoppingList(id, () => null)).toBe("refused");
      expect(await repo.listShoppingLists(friend)).toEqual([]);
      await repo.joinShoppingList(id, friend);
      expect((await repo.updateShoppingList(id, { title: "Uge 2" }))?.version).toBe(version + 5);
      expect(await repo.listShoppingLists(friend)).toMatchObject([{ id, title: "Uge 2", ownerId: owner }]);
      await repo.deleteShoppingList(id);
      expect(await repo.getShoppingList(id)).toBeNull();
      expect(await repo.changeShoppingList(id, (entries) => entries)).toBeNull();
    });

    it("adds people to a list, changes what they may do and removes them", async () => {
      const [owner, friend] = [`shop-${Math.random()}`, `shop-${Math.random()}`.replace(".", "-")];
      const { id, version } = await repo.createShoppingList(owner, { kind: "todo", title: "Hus", entries: [], link: "none" });
      await repo.setListPerson(id, friend, { role: "view", name: "Ven" });
      await repo.setListPerson(id, friend, { role: "edit", name: "Ven" });
      expect(await repo.listShoppingLists(friend)).toMatchObject([{ id, kind: "todo", link: "none", people: { [friend]: { role: "edit", name: "Ven" } } }]);
      await repo.setListPerson(id, friend, null);
      expect(await repo.listShoppingLists(friend)).toEqual([]);
      expect(await repo.updateShoppingList(id, { link: "view" })).toMatchObject({ link: "view", title: "Hus", people: {}, members: [owner], version: version + 4 });
      expect(await repo.setListPerson("no-such-list", friend, null)).toBeNull();
    });

    it("opens a list with keys, keeps history only while there is one, and works once per onceKey", async () => {
      const [first, second] = [hashSecret(`${Math.random()}`), hashSecret(`${Math.random()}`)];
      const { id } = await repo.createShoppingList("key-owner", { kind: "shopping", title: "Uge 1", entries: [], link: "edit" });
      const entry = (n: number) => ({ id: `entry-${n}`, kind: "item" as const, text: `Vare ${n}`, categoryId: null, doneAt: null });
      await repo.changeShoppingList(id, () => [entry(1)]);
      expect(await repo.createListKey("no-such-list", "x", first)).toBeNull();
      const one = await repo.createListKey(id, "One", first);
      const two = await repo.createListKey(id, "Two", second);
      if (!one || one === "full" || !two || two === "full") throw new Error("no key");
      expect(await repo.findListKey(first)).toMatchObject({ listId: id, name: "One", lastUsedAt: null });
      await repo.setListKeyUsed(first, "2026-12-30T00:00:00.000Z");
      expect((await repo.listListKeys(id)).find((key) => key.id === one.id)).toEqual({ ...one, lastUsedAt: "2026-12-30T00:00:00.000Z" });

      const add = (n: number, onceKey?: string) =>
        repo.workOnShoppingList(id, (list) => ({ entries: [...list.entries, entry(n)], answer: (after) => ({ version: after.version, count: after.entries.length }) }), onceKey);
      const answers = await Promise.all([add(2, "same"), add(3), add(2, "same")]);
      expect(answers[0]).toEqual(answers[2]);
      const list = await repo.getShoppingList(id);
      expect(list?.entries).toHaveLength(3);
      expect(list?.history?.map((item) => item.name).sort()).toEqual(["Vare 1", "Vare 2", "Vare 3"]);
      const fail = repo.workOnShoppingList(id, () => {
        throw new Error("refused");
      });
      await expect(fail).rejects.toThrow("refused");
      expect(await repo.workOnShoppingList("no-such-list", (l) => ({ entries: l.entries, answer: () => 1 }))).toBeNull();

      await repo.revokeListKey(id, one.id);
      expect(await repo.findListKey(first)).toBeNull();
      expect((await repo.getShoppingList(id))?.history).toHaveLength(3);
      await repo.revokeListKey(id, two.id);
      expect((await repo.getShoppingList(id))?.history).toBeUndefined();
      await repo.createListKey(id, "Three", first);
      await repo.deleteShoppingList(id);
      expect(await repo.findListKey(first)).toBeNull();
      expect(await add(4, "same")).toBeNull();
    });

    it("moves old todos into one private list, in order, exactly once", async () => {
      const [mine, theirs] = [`doer-${Math.random()}`, `doer-${Math.random()}`];
      const texts = ["a", "b", "c", "d"];
      await repo.addTodos(mine, texts);
      await Promise.all([1, 2, 3].map(() => repo.moveTodosToList(mine, "Min liste")));
      await repo.moveTodosToList(theirs, "Tom");
      const lists = await repo.listShoppingLists(mine);
      expect(lists).toMatchObject([{ kind: "todo", title: "Min liste", link: "none", ownerId: mine }]);
      expect(lists[0].entries.map((entry) => entry.text)).toEqual(texts);
      expect(await repo.listShoppingLists(theirs)).toEqual([]);
    });

    it("remembers special users and switches", async () => {
      const uid = `special-${Math.random()}`;
      await repo.setSpecialUser(uid, true);
      await repo.setFeature("todo", false);
      await repo.setFeature("songs", true);
      expect((await repo.getSiteAccess()).special).toContain(uid);
      expect((await repo.getSiteAccess()).switches).toMatchObject({ todo: false, songs: true });
      await repo.setSpecialUser(uid, false);
      expect((await repo.getSiteAccess()).special).not.toContain(uid);
      expect((await repo.getSiteAccess()).switches).toMatchObject({ todo: false });
    });

    it("skips saved lists that were deleted or made private, newest first", async () => {
      const owner = `owner-${Math.random()}`;
      const fan = `fan-${Math.random()}`;
      const first = await repo.createList(owner, { ...listInput, title: "First" });
      const second = await repo.createList(owner, { ...listInput, title: "Second" });
      const third = await repo.createList(owner, { ...listInput, title: "Third", occasionDate: "2030-05-01" });
      for (const list of [first, second, third]) {
        await repo.saveList(fan, list.id);
        await new Promise((resolve) => setTimeout(resolve, 3));
      }
      expect((await repo.listSavedLists(fan)).map((l) => l.title)).toEqual(["Third", "Second", "First"]);
      expect((await repo.listSavedLists(fan))[0].occasionDate).toBe("2030-05-01");

      await repo.deleteList(first.id);
      await repo.updateList(second.id, { visibility: "private" });
      expect((await repo.listSavedLists(fan)).map((l) => l.title)).toEqual(["Third"]);
      expect(await repo.isListSaved(fan, first.id)).toBe(false);

      // A list that becomes visible again shows up again.
      await repo.updateList(second.id, { visibility: "public" });
      expect((await repo.listSavedLists(fan)).map((l) => l.title)).toEqual(["Third", "Second"]);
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

it("treats lists from before sharing with people as shopping lists that the link can edit", () => {
  const old = { ownerId: "a", members: ["a"], title: "Uge 1", entries: [], version: 3, createdAt: "", updatedAt: "" };
  expect(withShoppingDefaults(old)).toEqual({ ...old, kind: "shopping", people: {}, link: "edit" });
  expect(withShoppingDefaults({ ...old, kind: "todo", link: "none" })).toMatchObject({ kind: "todo", link: "none" });
});
