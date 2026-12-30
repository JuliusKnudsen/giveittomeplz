import { z } from "zod";
import { MAX_QUANTITY } from "./item-text";
import type { BoughtItem } from "./shopping-history";

/**
 * Shared lists. Shopping lists and todo lists are the same thing with different words and pages, so both live here and are
 * stored in the same place; `kind` tells them apart.
 */
export const LIST_KINDS = ["shopping", "todo"] as const;
export type ListKind = (typeof LIST_KINDS)[number];

/** The address of a list. It is a secret when the link is open, so it must never reach statistics (see analytics.tsx). */
export const listPath = (kind: ListKind, id = "") => `${kind === "todo" ? "/todo" : "/indkob"}${id && `/${id}`}`;
export const isSecretPath = (path: string) => /^\/(todo|indkob)\/./.test(path);

export const LIST_ROLES = ["view", "edit"] as const;
export type ListRole = (typeof LIST_ROLES)[number];
/** What the link (and its QR code) gives to whoever has it. "none": only people who were added. */
export const LINK_ACCESS = ["none", ...LIST_ROLES] as const;
export type LinkAccess = (typeof LINK_ACCESS)[number];

export interface ListPerson {
  role: ListRole;
  /** What the owner knows them as: the name on their profile, or the email the owner typed. Only the owner sees it. */
  name: string;
}

/** A line on a shared list: a category (a heading) or an item, which may belong to a category. */
export interface ShoppingEntry {
  id: string;
  kind: "category" | "item";
  text: string;
  /** Only for items; null means "no category". */
  categoryId: string | null;
  /** When the item was checked off and moved to the archive. */
  doneAt: string | null;
  /** The rest is only for items, and missing on older ones. */
  quantity?: number | null;
  unit?: string | null;
  note?: string | null;
  /** The name of the key that added it from outside (/api/v1); never a person. */
  addedBy?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

/** Lets a program at home use one shopping list through /api/v1. The secret itself is shown once and never stored. */
export interface ListKey {
  id: string;
  name: string;
  createdAt: string;
  lastUsedAt: string | null;
}

export interface ShoppingList {
  id: string;
  kind: ListKind;
  ownerId: string;
  /** Signed-in people who have the list in their overview, the owner included. */
  members: string[];
  /** People the owner added, by user id. */
  people: Record<string, ListPerson>;
  link: LinkAccess;
  title: string;
  entries: ShoppingEntry[];
  /** Goes up by one on every change, so a phone can ask cheaply whether there is anything new. */
  version: number;
  createdAt: string;
  updatedAt: string;
  /** What is usually bought, for suggestions. Exists only while the list has a key. */
  history?: BoughtItem[];
}

/** What anyone with access gets. No user ids. */
export interface ShoppingView {
  kind: ListKind;
  title: string;
  entries: ShoppingEntry[];
  version: number;
  isOwner: boolean;
  canEdit: boolean;
}

/** For the owner only. */
export interface ListSharing {
  link: LinkAccess;
  people: (ListPerson & { uid: string })[];
}

/** The best of what the person was given and what the link gives everyone. Null means the list does not exist for them. */
export function roleOn(list: Pick<ShoppingList, "ownerId" | "people" | "link">, uid: string | undefined): ListRole | null {
  if (uid !== undefined && uid === list.ownerId) return "edit";
  const own = uid !== undefined && Object.hasOwn(list.people, uid) ? list.people[uid].role : null;
  if (own === "edit" || list.link === "edit") return "edit";
  return own === "view" || list.link === "view" ? "view" : null;
}

export interface ShoppingSummary {
  id: string;
  title: string;
  open: number;
  isOwner: boolean;
}

export const MAX_SHOPPING_LISTS = 50;
export const MAX_SHOPPING_ENTRIES = 500;
export const MAX_SHOPPING_TEXT = 300;
export const MAX_SHOPPING_TITLE = 80;
export const MAX_ADD_AT_ONCE = 50;
export const MAX_LIST_PEOPLE = 50;
export const MAX_LIST_KEYS = 10;
export const MAX_KEY_NAME = 40;
export const MAX_UNIT = 20;
export const MAX_NOTE = 200;

const id = z.string().regex(/^[A-Za-z0-9_-]{8,40}$/);
const text = z.string().trim().min(1).max(MAX_SHOPPING_TEXT);

/** The details of an item. Left out means "keep what it has". */
export const itemDetails = {
  quantity: z.number().positive().max(MAX_QUANTITY).nullish(),
  unit: z.string("unit must be text").trim().max(MAX_UNIT, `unit can have at most ${MAX_UNIT} characters`).nullish(),
  note: z.string("note must be text").trim().max(MAX_NOTE, `note can have at most ${MAX_NOTE} characters`).nullish(),
};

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
  z.object({ type: z.literal("edit"), id, text, categoryId: id.nullable(), ...itemDetails }),
  z.object({ type: z.literal("move"), id, categoryId: id.nullable() }),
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
          ...(entry.kind === "item" && { createdAt: timestamp, updatedAt: timestamp }),
        })),
      ];
    }
    case "done":
      return entries.map((entry) =>
        entry.id === action.id && entry.kind === "item" && Boolean(entry.doneAt) !== action.done
          ? { ...entry, doneAt: action.done ? timestamp : null, updatedAt: timestamp }
          : entry,
      );
    case "edit": {
      const isCategory = entries.some((entry) => entry.id === action.categoryId && entry.kind === "category");
      return entries.map((entry) => {
        if (entry.id !== action.id) return entry;
        if (entry.kind === "category") return { ...entry, text: action.text };
        const next: ShoppingEntry = { ...entry, text: action.text, categoryId: isCategory ? action.categoryId : null };
        if (action.quantity !== undefined) next.quantity = action.quantity;
        if (action.unit !== undefined) next.unit = action.unit || null;
        if (action.note !== undefined) next.note = action.note || null;
        const isSame = (["text", "categoryId", "quantity", "unit", "note"] as const).every((key) => (next[key] ?? null) === (entry[key] ?? null));
        return isSame ? entry : { ...next, updatedAt: timestamp };
      });
    }
    case "move": {
      // Only touches the category, so a text someone else is correcting at the same time is kept. The item lands last.
      const item = entries.find((entry) => entry.id === action.id && entry.kind === "item");
      const known = action.categoryId === null || entries.some((entry) => entry.id === action.categoryId && entry.kind === "category");
      if (!item || !known || item.categoryId === action.categoryId) return entries;
      return [...entries.filter((entry) => entry !== item), { ...item, categoryId: action.categoryId, updatedAt: timestamp }];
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
