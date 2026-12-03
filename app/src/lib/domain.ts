import { z } from "zod";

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

const optionalDate = z
  .union([z.iso.date(), z.literal("")])
  .nullish()
  .transform((value) => value || null);

const price = z.number().finite().min(0).max(10_000_000);

export const visibilitySchema = z.enum(["unlisted", "private"]);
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

export const wishInputSchema = z.object({
  title: z.string().trim().min(1).max(150),
  url: optionalUrl,
  imageUrl: optionalUrl,
  price: price.nullish().transform((value) => value ?? null),
  note: z.string().trim().max(500).default(""),
});
export type WishInput = z.infer<typeof wishInputSchema>;

export const wishPatchSchema = z
  .object({
    title: z.string().trim().min(1).max(150),
    url: optionalUrl,
    imageUrl: optionalUrl,
    price: price.nullable(),
    note: z.string().trim().max(500),
  })
  .partial();
export type WishPatch = z.infer<typeof wishPatchSchema>;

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

export type ReserveResult = "ok" | "not_found" | "already_reserved";
export type CancelResult = "ok" | "not_found" | "not_reserved" | "forbidden";
