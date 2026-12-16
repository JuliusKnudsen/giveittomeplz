import { newId, secretMatches } from "../ids";
import { normalizeName } from "../domain";
import type {
  CancelResult,
  ListInput,
  ListPatch,
  Profile,
  ReserveResult,
  TipsByMonth,
  Wish,
  WishCreate,
  WishList,
  WishUpdate,
} from "../domain";
import {
  applyWishUpdate,
  byName,
  newProfileDoc,
  newWishFields,
  profileMatches,
  toProfile,
  type ProfileDoc,
} from "./shared";
import type { Repository } from "./types";

const now = () => new Date().toISOString();

/** In-memory store for local development and tests. Data is lost on restart. */
export class MemoryRepository implements Repository {
  private lists = new Map<string, WishList>();
  private wishes = new Map<string, Map<string, Wish>>();
  private profiles = new Map<string, ProfileDoc>();
  private tips: TipsByMonth = {};

  async createList(ownerId: string, input: ListInput): Promise<WishList> {
    const timestamp = now();
    const list: WishList = {
      id: newId(),
      ownerId,
      title: input.title,
      description: input.description,
      occasionDate: input.occasionDate,
      visibility: input.visibility,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    this.lists.set(list.id, list);
    this.wishes.set(list.id, new Map());
    return { ...list };
  }

  async getList(id: string): Promise<WishList | null> {
    const list = this.lists.get(id);
    return list ? { ...list } : null;
  }

  async listListsByOwner(ownerId: string): Promise<WishList[]> {
    return [...this.lists.values()]
      .filter((list) => list.ownerId === ownerId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((list) => ({ ...list }));
  }

  async listPublicListsByOwner(ownerId: string): Promise<WishList[]> {
    return (await this.listListsByOwner(ownerId)).filter((list) => list.visibility === "public");
  }

  async updateList(id: string, patch: ListPatch): Promise<WishList | null> {
    const list = this.lists.get(id);
    if (!list) return null;
    const updated: WishList = { ...list, ...patch, updatedAt: now() };
    this.lists.set(id, updated);
    return { ...updated };
  }

  async deleteList(id: string): Promise<boolean> {
    this.wishes.delete(id);
    return this.lists.delete(id);
  }

  async addWish(listId: string, input: WishCreate): Promise<Wish | null> {
    const wishes = this.wishes.get(listId);
    if (!wishes) return null;
    const wish: Wish = { id: newId(), listId, ...newWishFields(input, now()) };
    wishes.set(wish.id, wish);
    return structuredClone(wish);
  }

  async getWish(listId: string, wishId: string): Promise<Wish | null> {
    const wish = this.wishes.get(listId)?.get(wishId);
    return wish ? structuredClone(wish) : null;
  }

  async listWishes(listId: string): Promise<Wish[]> {
    const wishes = this.wishes.get(listId);
    if (!wishes) return [];
    return [...wishes.values()]
      .sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt))
      .map((wish) => structuredClone(wish));
  }

  async updateWish(listId: string, wishId: string, patch: WishUpdate): Promise<Wish | null> {
    const wishes = this.wishes.get(listId);
    const wish = wishes?.get(wishId);
    if (!wishes || !wish) return null;
    const { id, listId: ownListId, ...fields } = wish;
    const updated: Wish = { id, listId: ownListId, ...applyWishUpdate(fields, patch, now()) };
    wishes.set(wishId, updated);
    return structuredClone(updated);
  }

  async deleteWish(listId: string, wishId: string): Promise<boolean> {
    return this.wishes.get(listId)?.delete(wishId) ?? false;
  }

  async reserveWish(
    listId: string,
    wishId: string,
    reservation: { reservedBy: string | null; tokenHash: string },
  ): Promise<ReserveResult> {
    const wish = this.wishes.get(listId)?.get(wishId);
    if (!wish) return "not_found";
    if (wish.reservation) return "already_reserved";
    wish.reservation = { ...reservation, reservedAt: now() };
    return "ok";
  }

  async cancelReservation(listId: string, wishId: string, secret: string): Promise<CancelResult> {
    const wish = this.wishes.get(listId)?.get(wishId);
    if (!wish) return "not_found";
    if (!wish.reservation) return "not_reserved";
    if (!secretMatches(secret, wish.reservation.tokenHash)) return "forbidden";
    wish.reservation = null;
    return "ok";
  }

  async getProfile(uid: string): Promise<Profile | null> {
    const doc = this.profiles.get(uid);
    return doc ? toProfile(uid, doc) : null;
  }

  async upsertProfile(uid: string, displayName: string): Promise<Profile> {
    const doc = newProfileDoc(displayName, this.profiles.get(uid)?.createdAt, now());
    this.profiles.set(uid, doc);
    return toProfile(uid, doc);
  }

  async deleteProfile(uid: string): Promise<boolean> {
    return this.profiles.delete(uid);
  }

  async searchProfiles(query: string, limit: number): Promise<Profile[]> {
    const normalized = normalizeName(query);
    if (!normalized) return [];
    return [...this.profiles.entries()]
      .filter(([, doc]) => profileMatches(doc, normalized))
      .map(([id, doc]) => toProfile(id, doc))
      .sort(byName)
      .slice(0, limit);
  }

  async getTips(): Promise<TipsByMonth> {
    return { ...this.tips };
  }

  async setTip(month: string, amount: number): Promise<void> {
    this.tips[month] = amount;
  }
}
