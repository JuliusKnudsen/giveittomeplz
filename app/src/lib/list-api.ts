import { z } from "zod";
import { newId } from "./ids";
import { itemKey, MAX_QUANTITY, parseItemText, sameUnit } from "./item-text";
import { groupShopping, itemDetails, MAX_ADD_AT_ONCE, MAX_SHOPPING_ENTRIES, type ShoppingEntry, type ShoppingList } from "./shopping";
import { scoreAt } from "./shopping-history";

/**
 * The outside view of a shopping list (/api/v1), for programs such as Home Assistant. It works on the same entries as the website.
 * Here categories are known by name and an item's place is counted within its category.
 */
export const MAX_API_NAME = 120;

/** An answer that is not the wanted one. `field` says where in the request the problem is. */
export class ApiProblem extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly field: string | null = null,
  ) {
    super(message);
  }
}

const name = z
  .string("name must be text")
  .trim()
  .min(1, "name must not be empty")
  .max(MAX_API_NAME, `name can have at most ${MAX_API_NAME} characters`);
const details = {
  ...itemDetails,
  quantity: z.number("quantity must be a positive number").positive("quantity must be a positive number").max(MAX_QUANTITY, "quantity is too large").nullish(),
  category: z.string("category must be text").trim().max(300).nullish(),
};

const newItemSchema = z
  .strictObject({ name: name.optional(), text: name.optional(), ...details })
  .superRefine((item, context) => {
    if ((item.name === undefined) === (item.text === undefined)) {
      context.addIssue({ code: "custom", path: ["name"], message: "give either name or text" });
    }
    for (const field of ["quantity", "unit"] as const) {
      if (item.text !== undefined && item[field] != null) {
        context.addIssue({ code: "custom", path: [field], message: `${field} cannot be combined with text; use name instead` });
      }
    }
  });

export const addItemsSchema = z.strictObject({
  items: z.array(newItemSchema, "items must be a list").min(1, "items must not be empty").max(MAX_ADD_AT_ONCE, `at most ${MAX_ADD_AT_ONCE} items at a time`),
});
export const patchItemSchema = z.strictObject({
  name: name.optional(),
  ...details,
  checked: z.boolean("checked must be true or false").optional(),
  position: z.number("position must be a whole number from 1").int("position must be a whole number from 1").min(1, "position must be a whole number from 1").optional(),
});
export type NewApiItem = z.output<typeof newItemSchema>;
export type ApiItemPatch = z.output<typeof patchItemSchema>;

type Entries = ShoppingEntry[];
export interface ApiItem {
  id: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  note: string | null;
  category: string | null;
  checked: boolean;
  position: number | null;
  added_by: string | null;
  created_at: string | null;
  updated_at: string | null;
  checked_at: string | null;
}

/** All items in the order of the website: open ones by category, then the archive, latest first. */
export function apiItems(entries: Entries): ApiItem[] {
  const { loose, categories, archive } = groupShopping(entries);
  const names = new Map(categories.map(({ category }) => [category.id, category.text]));
  const view = (entry: ShoppingEntry, position: number | null): ApiItem => ({
    id: entry.id,
    name: entry.text,
    quantity: entry.quantity ?? null,
    unit: entry.unit ?? null,
    note: entry.note ?? null,
    category: names.get(entry.categoryId ?? "") ?? null,
    checked: entry.doneAt !== null,
    position,
    added_by: entry.addedBy ?? null,
    created_at: entry.createdAt ?? null,
    updated_at: entry.updatedAt ?? null,
    checked_at: entry.doneAt,
  });
  return [...[loose, ...categories.map(({ items }) => items)].flatMap((items) => items.map((entry, index) => view(entry, index + 1))), ...archive.map((entry) => view(entry, null))];
}

export function apiList(list: ShoppingList) {
  const items = apiItems(list.entries);
  return {
    id: list.id,
    name: list.title,
    version: list.version,
    updated_at: list.updatedAt,
    open_count: items.filter((item) => !item.checked).length,
    categories: list.entries.filter((entry) => entry.kind === "category").map((entry) => entry.text),
    items,
  };
}

function categoryIdOf(entries: Entries, category: string, field: string): string {
  const found = entries.find((entry) => entry.kind === "category" && itemKey(entry.text) === itemKey(category));
  if (!found) throw new ApiProblem(400, "unknown_category", "the list has no category with that name", field);
  return found.id;
}

export type AddStatus = "created" | "merged" | "reopened" | "unchanged";

export function addItems(list: ShoppingList, items: NewApiItem[], addedBy: string, timestamp: string) {
  let entries = list.entries;
  const results = items.map((item, index): { status: AddStatus; id: string } => {
    const { name: text, quantity, unit } =
      item.text !== undefined ? parseItemText(item.text) : { name: item.name!, quantity: item.quantity ?? null, unit: item.unit || null };
    const categoryId = item.category ? categoryIdOf(entries, item.category, `items[${index}].category`) : null;
    const replace = (old: ShoppingEntry, patch: Partial<ShoppingEntry>) => {
      entries = entries.map((entry) => (entry === old ? { ...entry, ...patch, updatedAt: timestamp } : entry));
    };

    const same = entries.filter((entry) => entry.kind === "item" && itemKey(entry.text) === itemKey(text));
    const open = same.find((entry) => !entry.doneAt);
    if (open) {
      if (quantity === null || !sameUnit(open.unit ?? null, unit)) return { status: "unchanged", id: open.id };
      replace(open, { quantity: Math.round(((open.quantity ?? 0) + quantity) * 1000) / 1000 });
      return { status: "merged", id: open.id };
    }
    const [archived] = same.sort((a, b) => b.doneAt!.localeCompare(a.doneAt!));
    if (archived) {
      replace(archived, { doneAt: null, quantity, unit, addedBy, ...(item.note !== undefined && { note: item.note || null }), ...(categoryId && { categoryId }) });
      return { status: "reopened", id: archived.id };
    }
    const lastCategory = list.history?.find((bought) => itemKey(bought.name) === itemKey(text))?.categoryId;
    const known = entries.some((entry) => entry.kind === "category" && entry.id === lastCategory);
    const id = newId();
    entries = [
      ...entries,
      {
        id,
        kind: "item",
        text,
        // An explicit null means "no category"; left out means "where it was last time".
        categoryId: categoryId ?? (item.category === undefined && known ? lastCategory! : null),
        doneAt: null,
        quantity,
        unit,
        note: item.note || null,
        addedBy,
        createdAt: timestamp,
        updatedAt: timestamp,
      },
    ];
    return { status: "created", id };
  });
  if (entries.length > MAX_SHOPPING_ENTRIES && entries.length > list.entries.length) {
    throw new ApiProblem(409, "list_full", `the list holds at most ${MAX_SHOPPING_ENTRIES} lines; clear the checked items first`);
  }
  return { entries, results };
}

export function patchItem(entries: Entries, id: string, patch: ApiItemPatch, timestamp: string): Entries {
  const item = entries.find((entry) => entry.id === id && entry.kind === "item");
  if (!item) throw new ApiProblem(404, "item_not_found", "there is no such item on the list");
  const next: ShoppingEntry = { ...item };
  if (patch.name !== undefined) next.text = patch.name;
  if (patch.quantity !== undefined) next.quantity = patch.quantity;
  if (patch.unit !== undefined) next.unit = patch.unit || null;
  if (patch.note !== undefined) next.note = patch.note || null;
  if (patch.category !== undefined) next.categoryId = patch.category ? categoryIdOf(entries, patch.category, "category") : null;
  if (patch.checked !== undefined && patch.checked !== (item.doneAt !== null)) next.doneAt = patch.checked ? timestamp : null;

  const isChanged = (["text", "quantity", "unit", "note", "categoryId", "doneAt"] as const).some((key) => (next[key] ?? null) !== (item[key] ?? null));
  if (isChanged) next.updatedAt = timestamp;
  let result = isChanged ? entries.map((entry) => (entry === item ? next : entry)) : entries;

  if (patch.position !== undefined && next.doneAt) throw new ApiProblem(400, "invalid_position", "a checked item has no position", "position");
  if (patch.position !== undefined || next.categoryId !== item.categoryId) {
    const current = isChanged ? next : item;
    const others = result.filter((entry) => entry !== current);
    const neighbours = others.filter((entry) => entry.kind === "item" && !entry.doneAt && entry.categoryId === current.categoryId);
    // Without a position it lands last, as when it is dragged on the website.
    const following = patch.position === undefined ? undefined : neighbours[patch.position - 1];
    const place = following ? others.indexOf(following) : neighbours.length > 0 ? others.indexOf(neighbours[neighbours.length - 1]) + 1 : others.length;
    result = [...others.slice(0, place), current, ...others.slice(place)];
    const moved = result.some((entry, index) => entry.id !== entries[index].id);
    if (moved && !isChanged) result = result.map((entry) => (entry === item ? { ...item, updatedAt: timestamp } : entry));
  }
  return result;
}

export function suggestions(list: ShoppingList, limit: number, query: string, at: number) {
  const open = new Set(list.entries.filter((entry) => entry.kind === "item" && !entry.doneAt).map((entry) => itemKey(entry.text)));
  const categories = new Map(list.entries.filter((entry) => entry.kind === "category").map((entry) => [entry.id, entry.text]));
  const wanted = itemKey(query);
  return (list.history ?? [])
    .filter((item) => !open.has(itemKey(item.name)) && ` ${itemKey(item.name).replace(/[-/(]/g, " ")}`.includes(` ${wanted}`))
    .sort((a, b) => scoreAt(b, at) - scoreAt(a, at) || a.name.localeCompare(b.name, "da"))
    .slice(0, limit)
    .map((item) => ({
      name: item.name,
      unit: item.unit,
      category: categories.get(item.categoryId ?? "") ?? null,
      times_added: item.times,
      last_added_at: item.lastAddedAt,
    }));
}
