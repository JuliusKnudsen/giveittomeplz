import { newId, secretMatches, newSecret } from "../ids";
import { MAX_SAVED_LISTS, normalizeName } from "../domain";
import type {
  CancelResult,
  ListInput,
  ListPatch,
  Profile,
  ReserveResult,
  SaveListResult,
  SavedList,
  SavedListSummary,
  TipsByMonth,
  Wish,
  WishCreate,
  WishList,
  WishUpdate,
} from "../domain";
import {
  applyWishUpdate,
  bySavedAtDesc,
  byName,
  newProfileDoc,
  newWishFields,
  profileMatches,
  saveBlockedReason,
  toProfile,
  toSavedSummary,
  ANSWER_KEPT_MS,
  byCreatedAt,
  changedShoppingDoc,
  type ListKeyDoc,
  toListKey,
  workedShoppingDoc,
  newShoppingDoc,
  newTodoDocs,
  type ShoppingDoc,
  todosAsList,
  touched,
  withPerson,
  toTodo,
  type ProfileDoc,
  type TodoDoc,
} from "./shared";
import type { Feature, SiteAccess } from "../features";
import { MAX_LIST_KEYS, type LinkAccess, type ListKey, type ListPerson, type ShoppingEntry, type ShoppingList } from "../shopping";
import { historyFrom } from "../shopping-history";
import type { Todo } from "../todos";
import type { ListWork, NewListInput, Repository } from "./types";

const now = () => new Date().toISOString();

/** In-memory store for local development and tests. Data is lost on restart. */
export class MemoryRepository implements Repository {
  private lists = new Map<string, WishList>();
  private wishes = new Map<string, Map<string, Wish>>();
  private profiles = new Map<string, ProfileDoc>();
  private tips: TipsByMonth = {};
  private special = new Set<string>();
  private switches: SiteAccess["switches"] = {};
  private songTexts = new Map<string, Map<string, string>>();
  private shopping = new Map<string, ShoppingDoc>();
  private listKeys = new Map<string, ListKeyDoc>();
  private answers = new Map<string, { at: number; answer: string }>();
  private todos = new Map<string, Map<string, TodoDoc>>();
  private saved = new Map<string, Map<string, SavedList>>();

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

  async saveList(uid: string, listId: string): Promise<SaveListResult> {
    const blocked = saveBlockedReason(this.lists.get(listId) ?? null, uid);
    if (blocked) return blocked;
    const saved = this.saved.get(uid) ?? new Map<string, SavedList>();
    if (saved.has(listId)) return "ok";
    if (saved.size >= MAX_SAVED_LISTS) return "limit_reached";
    saved.set(listId, { listId, savedAt: now() });
    this.saved.set(uid, saved);
    return "ok";
  }

  async unsaveList(uid: string, listId: string): Promise<boolean> {
    return this.saved.get(uid)?.delete(listId) ?? false;
  }

  async isListSaved(uid: string, listId: string): Promise<boolean> {
    return this.saved.get(uid)?.has(listId) ?? false;
  }

  async listSavedLists(uid: string): Promise<SavedListSummary[]> {
    const saved = this.saved.get(uid);
    if (!saved) return [];
    const summaries: SavedListSummary[] = [];
    for (const entry of saved.values()) {
      const list = this.lists.get(entry.listId) ?? null;
      if (!list) {
        saved.delete(entry.listId);
        continue;
      }
      const ownerName = this.profiles.get(list.ownerId)?.displayName ?? null;
      const summary = toSavedSummary(entry, list, ownerName, this.wishes.get(list.id)?.size ?? 0);
      if (summary) summaries.push(summary);
    }
    return summaries.sort(bySavedAtDesc);
  }

  async getSongTexts(uid: string): Promise<Record<string, string>> {
    return Object.fromEntries(this.songTexts.get(uid) ?? []);
  }

  async setSongText(uid: string, songId: string, lyrics: string | null): Promise<void> {
    const texts = this.songTexts.get(uid) ?? new Map<string, string>();
    if (lyrics === null) texts.delete(songId);
    else texts.set(songId, lyrics);
    this.songTexts.set(uid, texts);
  }

  async addTodos(uid: string, texts: string[]): Promise<Todo[]> {
    const todos = this.todos.get(uid) ?? new Map<string, TodoDoc>();
    this.todos.set(uid, todos);
    return newTodoDocs(texts, now()).map((doc) => {
      const id = newId();
      todos.set(id, doc);
      return toTodo(id, doc);
    });
  }

  async moveTodosToList(uid: string, title: string): Promise<void> {
    const todos = this.todos.get(uid);
    if (!todos?.size) return;
    this.todos.delete(uid);
    await this.createShoppingList(uid, todosAsList([...todos], title));
  }

  async createShoppingList(ownerId: string, input: NewListInput): Promise<ShoppingList> {
    const id = newSecret();
    const doc = newShoppingDoc(ownerId, input, now());
    this.shopping.set(id, doc);
    return { id, ...doc };
  }

  async getShoppingList(id: string): Promise<ShoppingList | null> {
    const doc = this.shopping.get(id);
    return doc ? { id, ...doc } : null;
  }

  async listShoppingLists(uid: string): Promise<ShoppingList[]> {
    return [...this.shopping]
      .filter(([, doc]) => doc.members.includes(uid))
      .map(([id, doc]) => ({ id, ...doc }))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async changeShoppingList(id: string, change: (entries: ShoppingEntry[]) => ShoppingEntry[] | null): Promise<ShoppingList | "refused" | null> {
    const doc = this.shopping.get(id);
    if (!doc) return null;
    const next = changedShoppingDoc(doc, change, now());
    if (!next) return "refused";
    this.shopping.set(id, next);
    return { id, ...next };
  }

  async workOnShoppingList<T>(id: string, work: ListWork<T>, onceKey?: string): Promise<T | null> {
    const doc = this.shopping.get(id);
    if (!doc) return null;
    const kept = this.answers.get(`${id}/${onceKey}`);
    if (kept && kept.at > Date.now() - ANSWER_KEPT_MS) return JSON.parse(kept.answer) as T;
    const { next, answer } = workedShoppingDoc(id, doc, work, now());
    this.shopping.set(id, next);
    if (onceKey) this.answers.set(`${id}/${onceKey}`, { at: Date.now(), answer: JSON.stringify(answer) });
    return answer;
  }

  async updateShoppingList(id: string, patch: { title?: string; link?: LinkAccess }): Promise<ShoppingList | null> {
    return this.replaceList(id, (doc) => touched(doc, patch, now()));
  }

  async setListPerson(id: string, uid: string, person: ListPerson | null): Promise<ShoppingList | null> {
    return this.replaceList(id, (doc) => withPerson(doc, uid, person, now()));
  }

  private replaceList(id: string, change: (doc: ShoppingDoc) => ShoppingDoc): ShoppingList | null {
    const doc = this.shopping.get(id);
    if (!doc) return null;
    const next = change(doc);
    this.shopping.set(id, next);
    return { id, ...next };
  }

  async joinShoppingList(id: string, uid: string): Promise<void> {
    const doc = this.shopping.get(id);
    if (doc && !doc.members.includes(uid)) this.shopping.set(id, { ...doc, members: [...doc.members, uid] });
  }

  async deleteShoppingList(id: string): Promise<void> {
    this.shopping.delete(id);
    for (const [hash, key] of this.listKeys) if (key.listId === id) this.listKeys.delete(hash);
    for (const key of this.answers.keys()) if (key.startsWith(`${id}/`)) this.answers.delete(key);
  }

  async createListKey(listId: string, name: string, secretHash: string): Promise<ListKey | "full" | null> {
    const doc = this.shopping.get(listId);
    if (!doc) return null;
    if ((await this.listListKeys(listId)).length >= MAX_LIST_KEYS) return "full";
    const key: ListKeyDoc = { id: newId(), listId, name, createdAt: now(), lastUsedAt: null };
    this.listKeys.set(secretHash, key);
    if (!doc.history) this.shopping.set(listId, { ...doc, history: historyFrom(doc.entries, doc.createdAt) });
    return toListKey(key);
  }

  async listListKeys(listId: string): Promise<ListKey[]> {
    return [...this.listKeys.values()].filter((key) => key.listId === listId).map(toListKey).sort(byCreatedAt);
  }

  async revokeListKey(listId: string, keyId: string): Promise<void> {
    for (const [hash, key] of this.listKeys) if (key.listId === listId && key.id === keyId) this.listKeys.delete(hash);
    const doc = this.shopping.get(listId);
    if (!doc || (await this.listListKeys(listId)).length > 0) return;
    const rest = { ...doc };
    delete rest.history;
    this.shopping.set(listId, rest);
  }

  async findListKey(secretHash: string): Promise<(ListKey & { listId: string }) | null> {
    const key = this.listKeys.get(secretHash);
    return key ? { ...key } : null;
  }

  async setListKeyUsed(secretHash: string, at: string): Promise<void> {
    const key = this.listKeys.get(secretHash);
    if (key) this.listKeys.set(secretHash, { ...key, lastUsedAt: at });
  }

  async getSiteAccess(): Promise<SiteAccess> {
    return { special: [...this.special], switches: { ...this.switches } };
  }

  async setSpecialUser(uid: string, special: boolean): Promise<void> {
    if (special) this.special.add(uid);
    else this.special.delete(uid);
  }

  async setFeature(feature: Feature, on: boolean): Promise<void> {
    this.switches[feature] = on;
  }

  async getTips(): Promise<TipsByMonth> {
    return { ...this.tips };
  }

  async setTip(month: string, amount: number): Promise<void> {
    this.tips[month] = amount;
  }
}
