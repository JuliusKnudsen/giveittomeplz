import {
  nameTokens,
  normalizeName,
  type PriceInfo,
  type Profile,
  type Wish,
  type WishCreate,
  type WishUpdate,
} from "../domain";

/** The part of a wish that is stored (id and listId come from the document path). */
export type WishFields = Omit<Wish, "id" | "listId">;

function manualPrice(timestamp: string): PriceInfo {
  return { source: "manual", store: null, sourceUrl: null, checkedAt: timestamp };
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
    priceInfo: input.priceInfo !== undefined ? input.priceInfo : price !== null ? manualPrice(timestamp) : null,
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
  const { priceInfo, ...rest } = patch;
  const updated: WishFields = { ...current, ...rest, updatedAt: timestamp };
  if (priceInfo !== undefined) updated.priceInfo = priceInfo;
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

export const byName = (a: Profile, b: Profile) =>
  normalizeName(a.displayName).localeCompare(normalizeName(b.displayName), "da") || a.id.localeCompare(b.id);
