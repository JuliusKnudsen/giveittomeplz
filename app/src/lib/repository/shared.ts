import {
  nameTokens,
  normalizeName,
  type PriceChoice,
  type PriceInfo,
  type Profile,
  type SavedList,
  type SavedListSummary,
  type Wish,
  type WishCreate,
  type WishList,
  type WishUpdate,
} from "../domain";
import type { ListKey, ListPerson, ShoppingEntry, ShoppingList } from "../shopping";
import { updatedHistory } from "../shopping-history";
import type { Todo } from "../todos";
import type { ListWork, NewListInput } from "./types";

/** `position` keeps todos that were added together in the order they were written. */
export type TodoDoc = Omit<Todo, "id"> & { position: number };

export function newTodoDocs(texts: string[], timestamp: string): TodoDoc[] {
  const start = Date.now();
  return texts.map((text, index) => ({ text, createdAt: timestamp, doneAt: null, position: start + index / 1000 }));
}

export const toTodo = (id: string, { text, createdAt, doneAt }: TodoDoc): Todo => ({ id, text, createdAt, doneAt });

export type ShoppingDoc = Omit<ShoppingList, "id">;

export function newShoppingDoc(ownerId: string, input: NewListInput, timestamp: string): ShoppingDoc {
  return { ...input, ownerId, members: [ownerId], people: {}, version: 1, createdAt: timestamp, updatedAt: timestamp };
}

/** Lists from before kinds and sharing with people were all shopping lists that everyone with the link could edit. */
export function withShoppingDefaults(data: Omit<ShoppingDoc, "kind" | "people" | "link"> & Partial<ShoppingDoc>): ShoppingDoc {
  return { ...data, kind: data.kind ?? "shopping", people: data.people ?? {}, link: data.link ?? "edit" };
}

/** Todos from before lists, as entries of a list. `position` gives their order. */
export function todosAsList(todos: [id: string, doc: TodoDoc][], title: string): NewListInput {
  const entries = todos
    .sort(([, a], [, b]) => a.position - b.position)
    .map(([id, { text, doneAt }]): ShoppingEntry => ({ id, kind: "item", text, categoryId: null, doneAt }));
  return { kind: "todo", title, entries, link: "none" };
}

/** Every change to a list. The version goes up, so open pages notice it, also when it only changes what they may do. */
export function touched(doc: ShoppingDoc, patch: Partial<ShoppingDoc>, timestamp: string): ShoppingDoc {
  return { ...doc, ...patch, version: doc.version + 1, updatedAt: timestamp };
}

/** The changed document, the same object when nothing changed, or null when `change` refused. */
export function changedShoppingDoc(doc: ShoppingDoc, change: (entries: ShoppingEntry[]) => ShoppingEntry[] | null, timestamp: string): ShoppingDoc | null {
  const entries = change(doc.entries);
  if (!entries) return null;
  return JSON.stringify(entries) === JSON.stringify(doc.entries) ? doc : withEntries(doc, entries, timestamp);
}

function withEntries(doc: ShoppingDoc, entries: ShoppingEntry[], timestamp: string): ShoppingDoc {
  return touched(doc, { entries, ...(doc.history && { history: updatedHistory(doc.history, doc.entries, entries, timestamp) }) }, timestamp);
}

/** Does the work on the list as it is now. The document is the same object when nothing changed. */
export function workedShoppingDoc<T>(id: string, doc: ShoppingDoc, work: ListWork<T>, timestamp: string): { next: ShoppingDoc; answer: T } {
  const { entries, answer } = work({ id, ...doc }, timestamp);
  const next = changedShoppingDoc(doc, () => entries, timestamp)!;
  return { next, answer: answer({ id, ...next }) };
}

/** How long a repeated request gets the first answer. */
export const ANSWER_KEPT_MS = 24 * 3600_000;

/** Stored under the hash of the key's secret. */
export interface ListKeyDoc extends ListKey {
  listId: string;
}

export const toListKey = ({ id, name, createdAt, lastUsedAt }: ListKeyDoc): ListKey => ({ id, name, createdAt, lastUsedAt });
export const byCreatedAt = (a: ListKey, b: ListKey) => a.createdAt.localeCompare(b.createdAt);

/** Someone who is removed also loses the list from their overview. */
export function withPerson(doc: ShoppingDoc, uid: string, person: ListPerson | null, timestamp: string): ShoppingDoc {
  const others = Object.fromEntries(Object.entries(doc.people).filter(([member]) => member !== uid));
  const members = doc.members.filter((member) => member !== uid);
  return touched(doc, person ? { people: { ...others, [uid]: person }, members: [...members, uid] } : { people: others, members }, timestamp);
}

/** The part of a wish that is stored (id and listId come from the document path). */
export type WishFields = Omit<Wish, "id" | "listId">;

/** A price the owner typed, or picked from the comparison. Both are the owner's own and never refreshed automatically. */
function manualPrice(timestamp: string, choice?: PriceChoice | null): PriceInfo {
  const info: PriceInfo = { source: "manual", store: null, sourceUrl: null, checkedAt: timestamp };
  return choice ? { ...info, store: choice.store, seenOn: choice.seenOn, original: choice.original } : info;
}

export function newWishFields(input: WishCreate, timestamp: string): WishFields {
  const price = input.price;
  return {
    title: input.title,
    url: input.url,
    imageUrl: input.imageUrl,
    price,
    note: input.note,
    priority: input.priority,
    autoPrice: input.autoPrice,
    priceInfo: input.priceInfo !== undefined ? input.priceInfo : price !== null ? manualPrice(timestamp, input.priceChoice) : null,
    siteCheck: input.siteCheck ?? null,
    position: Date.now(),
    createdAt: timestamp,
    updatedAt: timestamp,
    reservation: null,
  };
}

/**
 * Applies an owner/server edit. A price typed by the owner is recorded as manual
 * unless the server supplies where an automatic price came from.
 */
export function applyWishUpdate(current: WishFields, patch: WishUpdate, timestamp: string): WishFields {
  const { priceInfo, priceChoice, ...rest } = patch;
  const updated: WishFields = { ...current, ...rest, updatedAt: timestamp };
  if (priceInfo !== undefined) updated.priceInfo = priceInfo;
  else if (priceChoice && updated.price !== null) updated.priceInfo = manualPrice(timestamp, priceChoice);
  // Saving a form re-sends the unchanged price; only a real change turns an automatic price into a manual one.
  else if (patch.price !== undefined && patch.price !== current.price) {
    updated.priceInfo = patch.price === null ? null : manualPrice(timestamp);
  }
  return updated;
}

/** Fills in fields that older documents do not have yet. */
export function withWishDefaults(data: Partial<WishFields>): WishFields {
  return {
    title: data.title ?? "",
    url: data.url ?? null,
    imageUrl: data.imageUrl ?? null,
    price: data.price ?? null,
    note: data.note ?? "",
    priority: data.priority ?? "normal",
    autoPrice: data.autoPrice ?? false,
    priceInfo: data.priceInfo ?? null,
    siteCheck: data.siteCheck ?? null,
    position: data.position ?? 0,
    createdAt: data.createdAt ?? "",
    updatedAt: data.updatedAt ?? "",
    reservation: data.reservation ?? null,
  };
}

export interface ProfileDoc {
  displayName: string;
  nameLower: string;
  tokens: string[];
  createdAt: string;
  updatedAt: string;
}

export function newProfileDoc(displayName: string, createdAt: string | undefined, timestamp: string): ProfileDoc {
  return {
    displayName,
    nameLower: normalizeName(displayName),
    tokens: nameTokens(displayName),
    createdAt: createdAt ?? timestamp,
    updatedAt: timestamp,
  };
}

export function toProfile(id: string, doc: ProfileDoc): Profile {
  return { id, displayName: doc.displayName, createdAt: doc.createdAt, updatedAt: doc.updatedAt };
}

export function profileMatches(doc: ProfileDoc, normalizedQuery: string): boolean {
  // Tokens are single-word prefixes, so only a query without spaces can match them.
  return doc.nameLower.startsWith(normalizedQuery) || doc.tokens.includes(normalizedQuery);
}

/** Why a list cannot be saved by this user, or null when it can. Private lists look like missing ones. */
export function saveBlockedReason(list: WishList | null, uid: string): "not_found" | "own_list" | null {
  if (!list || list.visibility === "private") return "not_found";
  return list.ownerId === uid ? "own_list" : null;
}

/** Null when the list is gone or private; otherwise the privacy-safe summary shown to the saver. */
export function toSavedSummary(
  saved: SavedList,
  list: WishList | null,
  ownerName: string | null,
  wishCount: number,
): SavedListSummary | null {
  if (!list || list.visibility === "private") return null;
  return {
    id: list.id,
    title: list.title,
    ownerName,
    occasionDate: list.occasionDate,
    wishCount,
    savedAt: saved.savedAt,
  };
}

export const bySavedAtDesc = (a: SavedListSummary, b: SavedListSummary) => b.savedAt.localeCompare(a.savedAt);

export const byName = (a: Profile, b: Profile) =>
  normalizeName(a.displayName).localeCompare(normalizeName(b.displayName), "da") || a.id.localeCompare(b.id);
