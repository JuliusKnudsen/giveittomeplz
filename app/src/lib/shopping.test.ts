import { describe, expect, it } from "vitest";
import { applyShoppingAction as apply, groupShopping, MAX_SHOPPING_ENTRIES, shoppingActionSchema, type ShoppingAction, type ShoppingEntry } from "./shopping";
import { TEMPLATE_IDS, templateEntries } from "./shopping-templates";

const add = (...entries: [id: string, kind: "category" | "item", categoryId?: string][]): ShoppingAction => ({
  type: "add",
  entries: entries.map(([id, kind, categoryId]) => ({ id, kind, text: id, categoryId: categoryId ?? null })),
});
const run = (actions: ShoppingAction[], from: ShoppingEntry[] = []) => actions.reduce((entries, action, i) => apply(entries, action, `t${i}`), from);
const base = run([add(["cat", "category"], ["milk", "item", "cat"], ["soap", "item"])]);

describe("shopping list actions", () => {
  it("groups items by category and moves checked ones to the archive and back", () => {
    const done = run([{ type: "done", id: "soap", done: true }, { type: "done", id: "milk", done: true }], base);
    expect(groupShopping(done).archive.map((entry) => entry.id)).toEqual(["milk", "soap"]);
    expect(groupShopping(done).categories[0].items).toEqual([]);
    const back = groupShopping(apply(done, { type: "done", id: "milk", done: false }, "x"));
    expect([back.categories[0].items[0].id, back.archive.map((entry) => entry.id)]).toEqual(["milk", ["soap"]]);
  });

  it("gives the same result when an action arrives twice", () => {
    const actions: ShoppingAction[] = [
      add(["new", "item", "cat"]),
      { type: "done", id: "milk", done: true },
      { type: "edit", id: "soap", text: "Sæbe", categoryId: "cat" },
      { type: "move", id: "soap", categoryId: "cat" },
      { type: "remove", id: "cat" },
      { type: "clear", ids: ["milk", "soap"] },
    ];
    for (const action of actions) {
      const once = apply(base, action, "t");
      expect(apply(once, action, "later")).toEqual(once);
    }
  });

  it("keeps the items when their category is removed, and ignores unknown categories", () => {
    expect(groupShopping(apply(base, { type: "remove", id: "cat" }, "t")).loose.map((entry) => entry.id)).toEqual(["milk", "soap"]);
    expect(apply([], add(["a", "item", "gone"]), "t")[0].categoryId).toBeNull();
    expect(apply(base, { type: "done", id: "cat", done: true }, "t")).toEqual(base);
  });

  it("moves an item to the end of another category, or out of it, and nothing else", () => {
    const moved = groupShopping(apply(base, { type: "move", id: "soap", categoryId: "cat" }, "t"));
    expect([moved.loose, moved.categories[0].items.map((entry) => entry.id)]).toEqual([[], ["milk", "soap"]]);
    expect(groupShopping(apply(base, { type: "move", id: "milk", categoryId: null }, "t")).loose.map((entry) => entry.id)).toEqual(["soap", "milk"]);
    expect(apply(base, { type: "move", id: "milk", categoryId: "gone" }, "t")).toEqual(base);
    expect(apply(base, { type: "move", id: "cat", categoryId: "cat" }, "t")).toEqual(base);
  });

  it("only clears what is still in the archive", () => {
    expect(apply(base, { type: "clear", ids: ["milk"] }, "t")).toEqual(base);
  });
});

it("has valid templates in both languages with the same shape", () => {
  for (const template of TEMPLATE_IDS) {
    let n = 0;
    const [da, en] = (["da", "en"] as const).map((locale) => templateEntries(template, locale, () => `template-${n++}`));
    expect(da.map((entry) => entry.kind)).toEqual(en.map((entry) => entry.kind));
    expect(da.length).toBeLessThan(MAX_SHOPPING_ENTRIES);
    for (const entry of [...da, ...en]) expect(shoppingActionSchema.safeParse({ type: "add", entries: [entry] }).success).toBe(true);
  }
});
