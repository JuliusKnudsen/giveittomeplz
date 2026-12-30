import { itemKey } from "./item-text";
import type { ShoppingEntry } from "./shopping";

/** What a list remembers about an item after it is gone, to suggest it again. Only kept while the list has a key (see list-api.ts). */
export interface BoughtItem {
  name: string;
  unit: string | null;
  categoryId: string | null;
  times: number;
  /** Like `times`, but every addition counts half as much for each HALF_LIFE that has passed. As of `lastAddedAt`. */
  score: number;
  lastAddedAt: string;
}

const MAX_HISTORY = 300;
const HALF_LIFE_MS = 45 * 24 * 3600_000;
/** Something put back sooner than this was checked off by mistake, not bought again. */
const UNDO_MS = 3600_000;

export const scoreAt = (item: BoughtItem, at: number) => item.score * 0.5 ** (Math.max(0, at - Date.parse(item.lastAddedAt)) / HALF_LIFE_MS);

function remember(known: Map<string, BoughtItem>, entry: ShoppingEntry, at: string) {
  const key = itemKey(entry.text);
  const old = known.get(key);
  known.set(key, {
    name: entry.text,
    unit: entry.unit ?? old?.unit ?? null,
    categoryId: entry.categoryId ?? old?.categoryId ?? null,
    times: (old?.times ?? 0) + 1,
    score: (old ? scoreAt(old, Date.parse(at)) : 0) + 1,
    lastAddedAt: at,
  });
}

/** The start of a history: what is on the list and in its archive. */
export function historyFrom(entries: ShoppingEntry[], listCreatedAt: string): BoughtItem[] {
  const known = new Map<string, BoughtItem>();
  const items = entries
    .filter((entry) => entry.kind === "item")
    .map((entry) => ({ entry, at: entry.createdAt ?? entry.doneAt ?? listCreatedAt }))
    .sort((a, b) => a.at.localeCompare(b.at));
  for (const { entry, at } of items) remember(known, entry, at);
  return [...known.values()];
}

/** Compares the list before and after a change, so it does not matter whether the change came from the website or from outside. */
export function updatedHistory(history: BoughtItem[], before: ShoppingEntry[], after: ShoppingEntry[], timestamp: string): BoughtItem[] {
  const old = new Map(before.map((entry) => [entry.id, entry]));
  const known = new Map(history.map((item) => [itemKey(item.name), item]));
  for (const entry of after) {
    const previous = old.get(entry.id);
    if (entry.kind !== "item" || entry === previous) continue;
    const putBack = previous?.doneAt && !entry.doneAt && Date.parse(timestamp) - Date.parse(previous.doneAt) > UNDO_MS;
    if (!previous || putBack) remember(known, entry, timestamp);
    else if (entry.categoryId && entry.categoryId !== previous.categoryId) {
      // Moved on the website: the item goes there by itself the next time.
      const key = itemKey(entry.text);
      const item = known.get(key);
      if (item) known.set(key, { ...item, categoryId: entry.categoryId });
    }
  }
  const items = [...known.values()];
  if (items.length <= MAX_HISTORY) return items;
  const at = Date.parse(timestamp);
  return items.sort((a, b) => scoreAt(b, at) - scoreAt(a, at)).slice(0, MAX_HISTORY);
}
