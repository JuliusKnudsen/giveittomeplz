import { z } from "zod";
import { cleanProductUrl } from "./amazon";

const httpUrl = z
  .string()
  .trim()
  .max(2000)
  .refine((value) => {
    try {
      const { protocol } = new URL(value);
      return protocol === "http:" || protocol === "https:";
    } catch {
      return false;
    }
  }, "Must be a valid http(s) URL");

const optionalUrl = z
  .union([httpUrl, z.literal("")])
  .nullish()
  .transform((value) => (value ? value : null));

/** Product links are stored in their clean form, without Amazon's tracking parameters. */
const optionalProductUrl = optionalUrl.transform((value) => (value ? cleanProductUrl(value) : null));

const optionalDate = z
  .union([z.iso.date(), z.literal("")])
  .nullish()
  .transform((value) => value || null);

const price = z.number().finite().min(0).max(10_000_000);

export const visibilitySchema = z.enum(["unlisted", "public", "private"]);
export type Visibility = z.infer<typeof visibilitySchema>;

export const listInputSchema = z.object({
  title: z.string().trim().min(1).max(100),
  description: z.string().trim().max(1000).default(""),
  occasionDate: optionalDate,
  visibility: visibilitySchema.default("unlisted"),
});
export type ListInput = z.infer<typeof listInputSchema>;

export const listPatchSchema = z
  .object({
    title: z.string().trim().min(1).max(100),
    description: z.string().trim().max(1000),
    occasionDate: optionalDate,
    visibility: visibilitySchema,
  })
  .partial();
export type ListPatch = z.infer<typeof listPatchSchema>;

export const prioritySchema = z.enum(["normal", "high"]);
export type Priority = z.infer<typeof prioritySchema>;

/** Sent when the owner picked a price from the comparison, so the label can say where it is from. The price stays the owner's own. */
const priceChoiceSchema = z.object({
  store: z.string().trim().min(1).max(60),
  /** Site the price was read on when that was not the shop itself, e.g. "idealo.de". */
  seenOn: z
    .string()
    .trim()
    .toLowerCase()
    .max(100)
    .regex(/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/)
    .nullish()
    .transform((value) => value ?? null),
  /** The shop's own amount when the price was converted to DKK. */
  original: z
    .object({ amount: z.number().finite().gt(0).lt(1_000_000), currency: z.string().regex(/^[A-Z]{3}$/) })
    .nullish()
    .transform((value) => value ?? null),
});
export type PriceChoice = z.infer<typeof priceChoiceSchema>;

export const wishInputSchema = z.object({
  title: z.string().trim().min(1).max(150),
  url: optionalProductUrl,
  imageUrl: optionalUrl,
  price: price.nullish().transform((value) => value ?? null),
  note: z.string().trim().max(500).default(""),
  priority: prioritySchema.default("normal"),
  autoPrice: z.boolean().default(false),
  priceChoice: priceChoiceSchema.nullish(),
});
export type WishInput = z.infer<typeof wishInputSchema>;

export const wishPatchSchema = z
  .object({
    title: z.string().trim().min(1).max(150),
    url: optionalProductUrl,
    imageUrl: optionalUrl,
    price: price.nullable(),
    note: z.string().trim().max(500),
    priority: prioritySchema,
    autoPrice: z.boolean(),
    priceChoice: priceChoiceSchema.nullable(),
  })
  .partial();
export type WishPatch = z.infer<typeof wishPatchSchema>;

/** Where a wish's price came from. Automatic prices are estimates and are labelled as such. */
export interface PriceInfo {
  /** "manual" = typed or chosen by the owner (chosen from the comparison when `store` is set), "link" = read from the product page, "ai" = read from the page by AI, "search" = legacy. */
  source: "manual" | "link" | "ai" | "search";
  store: string | null;
  sourceUrl: string | null;
  checkedAt: string;
  /** Only for a price chosen from the comparison: where it was read, and the amount before conversion to DKK. */
  seenOn?: string | null;
  original?: { amount: number; currency: string } | null;
}

/** Traffic-light result of the automatic shop check. */
export type SiteLevel = "good" | "caution" | "bad";

/** One finding behind a shop check. `key` selects a translated sentence (`trust.fact.<key>`), `params` fill it in. */
export interface SiteFact {
  key: string;
  tone: "good" | "bad" | "neutral";
  params?: Record<string, string | number>;
}

/**
 * An automatic, best-effort assessment of the shop a wish links to. It is built from facts we collected ourselves
 * (domain age, contact details, ...), never from Google-grounded Gemini output, so it may be stored and shown to visitors.
 */
export interface SiteCheck {
  level: SiteLevel;
  /** Host that was checked, e.g. "elgiganten.dk". */
  host: string;
  checkedAt: string;
  facts: SiteFact[];
  /** Short AI-written assessment in both UI languages, or null when AI is off or failed. */
  summary: { da: string; en: string } | null;
}

/** Server-side extras that clients cannot set directly. */
export type WishCreate = WishInput & { priceInfo?: PriceInfo | null; siteCheck?: SiteCheck | null };
export type WishUpdate = WishPatch & { priceInfo?: PriceInfo | null; siteCheck?: SiteCheck | null };

export const profileInputSchema = z.object({
  displayName: z.string().trim().min(2).max(50),
});
export type ProfileInput = z.infer<typeof profileInputSchema>;

/** A profile exists only when its owner opted in to being found by name. */
export interface Profile {
  id: string;
  displayName: string;
  createdAt: string;
  updatedAt: string;
}

/** Lower-cased, whitespace-collapsed form used for prefix search. */
export function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLocaleLowerCase("da");
}

/** Every prefix (2+ letters) of every word of a name, so "knuds" finds "Anders Knudsen". */
export function nameTokens(name: string): string[] {
  const tokens = new Set<string>();
  for (const word of normalizeName(name).split(" ").filter(Boolean)) {
    for (let length = MIN_SEARCH_LENGTH; length <= word.length; length++) tokens.add(word.slice(0, length));
  }
  return [...tokens];
}

export const MIN_SEARCH_LENGTH = 2;

export const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
export const tipUpdateSchema = z.object({
  month: monthSchema,
  amount: z.number().finite().min(0).max(10_000_000),
});
export type TipUpdate = z.infer<typeof tipUpdateSchema>;

/** Tips received per calendar month (DKK), entered by the site owner. */
export type TipsByMonth = Record<string, number>;

export const reserveInputSchema = z.object({
  name: z
    .string()
    .trim()
    .max(50)
    .nullish()
    .transform((value) => value || null),
});
export type ReserveInput = z.infer<typeof reserveInputSchema>;

export interface WishList {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  occasionDate: string | null;
  visibility: Visibility;
  createdAt: string;
  updatedAt: string;
}

export interface Reservation {
  reservedBy: string | null;
  tokenHash: string;
  reservedAt: string;
}

export interface Wish {
  id: string;
  listId: string;
  title: string;
  url: string | null;
  imageUrl: string | null;
  price: number | null;
  note: string;
  priority: Priority;
  autoPrice: boolean;
  priceInfo: PriceInfo | null;
  siteCheck: SiteCheck | null;
  position: number;
  createdAt: string;
  updatedAt: string;
  reservation: Reservation | null;
}

/** What the list owner sees. Reservation data is deliberately absent to keep gifts a surprise. */
export type OwnerWish = Omit<Wish, "reservation">;

/** What visitors see. The reserver's token hash never leaves the server. */
export type PublicWish = Omit<Wish, "reservation"> & {
  reserved: boolean;
  reservedBy: string | null;
};

export function toOwnerWish(wish: Wish): OwnerWish {
  const owner: Partial<Wish> = { ...wish };
  delete owner.reservation;
  return owner as OwnerWish;
}

export function toPublicWish(wish: Wish): PublicWish {
  const publicWish: Partial<Wish> = { ...wish };
  delete publicWish.reservation;
  return {
    ...(publicWish as OwnerWish),
    reserved: wish.reservation !== null,
    reservedBy: wish.reservation?.reservedBy ?? null,
  };
}

/** Most lists one account can bookmark. */
export const MAX_SAVED_LISTS = 200;

/** A bookmark kept per signed-in user so saved lists follow them across devices. */
export interface SavedList {
  listId: string;
  savedAt: string;
}

/** What the "Saved lists" view shows. Contains no wishes and no reservation data. */
export interface SavedListSummary {
  id: string;
  title: string;
  /** Only set when the owner opted in to a profile. */
  ownerName: string | null;
  occasionDate: string | null;
  wishCount: number;
  savedAt: string;
}

/** "not_found" also covers private lists, so their existence is not leaked. */
export type SaveListResult = "ok" | "not_found" | "own_list" | "limit_reached";

export type ReserveResult = "ok" | "not_found" | "already_reserved";
export type CancelResult = "ok" | "not_found" | "not_reserved" | "forbidden";
