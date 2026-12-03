import { newId, secretMatches } from "../ids";
import type {
  CancelResult,
  ListInput,
  ListPatch,
  ReserveResult,
  Wish,
  WishInput,
  WishList,
  WishPatch,
} from "../domain";
import type { Repository } from "./types";

const now = () => new Date().toISOString();

/** In-memory store for local development and tests. Data is lost on restart. */
export class MemoryRepository implements Repository {
  private lists = new Map<string, WishList>();
  private wishes = new Map<string, Map<string, Wish>>();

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

  async addWish(listId: string, input: WishInput): Promise<Wish | null> {
    const wishes = this.wishes.get(listId);
    if (!wishes) return null;
    const timestamp = now();
    const wish: Wish = {
      id: newId(),
      listId,
      title: input.title,
      url: input.url,
      imageUrl: input.imageUrl,
      price: input.price,
      note: input.note,
      position: Date.now(),
      createdAt: timestamp,
      updatedAt: timestamp,
      reservation: null,
    };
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

  async updateWish(listId: string, wishId: string, patch: WishPatch): Promise<Wish | null> {
    const wishes = this.wishes.get(listId);
    const wish = wishes?.get(wishId);
    if (!wishes || !wish) return null;
    const updated: Wish = { ...wish, ...patch, updatedAt: now() };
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
}
