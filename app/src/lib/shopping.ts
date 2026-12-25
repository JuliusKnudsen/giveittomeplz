import { z } from "zod";

/** A line on a shared list: a category (a heading) or an item, which may belong to a category. */
export interface ShoppingEntry {
  id: string;
  kind: "category" | "item";
  text: string;
  /** Only for items; null means "no category". */
  categoryId: string | null;
  /** When the item was checked off and moved to the archive. */
  doneAt: string | null;
}

export interface ShoppingList {
  id: string;
  ownerId: string;
  /** Signed-in people who have the list in their overview, the owner included. */
  members: string[];
  title: string;
  entries: ShoppingEntry[];
  /** Goes up by one on every change, so a phone can ask cheaply whether there is anything new. */
  version: number;
  createdAt: string;
  updatedAt: string;
}

/** What anyone with the link gets. No user ids. */
export interface ShoppingView {
  title: string;
  entries: ShoppingEntry[];
  version: number;
  isOwner: boolean;
}

export interface ShoppingSummary {
  id: string;
  title: string;
  open: number;
  isOwner: boolean;
}

export const MAX_SHOPPING_LISTS = 50;
export const MAX_SHOPPING_ENTRIES = 400;
export const MAX_SHOPPING_TEXT = 150;
export const MAX_SHOPPING_TITLE = 80;
export const MAX_ADD_AT_ONCE = 50;

const id = z.string().regex(/^[A-Za-z0-9_-]{8,40}$/);
const text = z.string().trim().min(1).max(MAX_SHOPPING_TEXT);

/**
 * Every action can safely be applied twice: a phone with bad reception sends it again when it never got an answer.
 * New entries therefore get their id on the phone.
 */
export const shoppingActionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("add"),
    entries: z
      .array(z.object({ id, kind: z.enum(["category", "item"]), text, categoryId: id.nullable() }))
      .min(1)
      .max(MAX_ADD_AT_ONCE),
  }),
  z.object({ type: z.literal("done"), id, done: z.boolean() }),
  z.object({ type: z.literal("edit"), id, text, categoryId: id.nullable() }),
  z.object({ type: z.literal("remove"), id }),
  z.object({ type: z.literal("clear"), ids: z.array(id).min(1).max(MAX_SHOPPING_ENTRIES) }),
]);

export type ShoppingAction = z.infer<typeof shoppingActionSchema>;

/** Used by the server for the real change, and by the browser to show it at once. */
export function applyShoppingAction(entries: ShoppingEntry[], action: ShoppingAction, timestamp: string): ShoppingEntry[] {
  switch (action.type) {
    case "add": {
      const known = new Set(entries.map((entry) => entry.id));
      const fresh = action.entries.filter((entry) => !known.has(entry.id));
      const categories = new Set([...entries, ...fresh].filter((entry) => entry.kind === "category").map((entry) => entry.id));
      return [
        ...entries,
        ...fresh.map((entry) => ({
          ...entry,
          categoryId: entry.kind === "item" && entry.categoryId && categories.has(entry.categoryId) ? entry.categoryId : null,
          doneAt: null,
        })),
      ];
    }
    case "done":
      return entries.map((entry) =>
        entry.id === action.id && entry.kind === "item" && Boolean(entry.doneAt) !== action.done
          ? { ...entry, doneAt: action.done ? timestamp : null }
          : entry,
      );
    case "edit": {
      const isCategory = entries.some((entry) => entry.id === action.categoryId && entry.kind === "category");
      return entries.map((entry) =>
        entry.id === action.id ? { ...entry, text: action.text, categoryId: entry.kind === "item" && isCategory ? action.categoryId : null } : entry,
      );
    }
    case "remove":
      // Removing a category keeps its items; they just lose their heading.
      return entries
        .filter((entry) => entry.id !== action.id)
        .map((entry) => (entry.categoryId === action.id ? { ...entry, categoryId: null } : entry));
    case "clear": {
      // Something put back on the list in the meantime is kept.
      const ids = new Set(action.ids);
      return entries.filter((entry) => !(entry.doneAt && ids.has(entry.id)));
    }
  }
}

/** Splits the list for display: items without a category, each category with its open items, and the archive, latest first. */
export function groupShopping(entries: ShoppingEntry[]) {
  const open = entries.filter((entry) => entry.kind === "item" && !entry.doneAt);
  return {
    loose: open.filter((entry) => !entry.categoryId),
    categories: entries
      .filter((entry) => entry.kind === "category")
      .map((category) => ({ category, items: open.filter((entry) => entry.categoryId === category.id) })),
    archive: entries.filter((entry) => entry.doneAt).sort((a, b) => b.doneAt!.localeCompare(a.doneAt!)),
  };
}
