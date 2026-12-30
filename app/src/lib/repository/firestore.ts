import type { Firestore } from "firebase-admin/firestore";
import { FieldValue } from "firebase-admin/firestore";
import { newId, secretMatches, newSecret } from "../ids";
import { MAX_SAVED_LISTS, normalizeName } from "../domain";
import type {
  CancelResult,
  ListInput,
  ListPatch,
  Profile,
  Reservation,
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
  saveBlockedReason,
  toProfile,
  toSavedSummary,
  withWishDefaults,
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
  withShoppingDefaults,
  toTodo,
  type ProfileDoc,
  type TodoDoc,
  type WishFields,
} from "./shared";
import type { Feature, SiteAccess } from "../features";
import { MAX_LIST_KEYS, type LinkAccess, type ListKey, type ListPerson, type ShoppingEntry, type ShoppingList } from "../shopping";
import { historyFrom } from "../shopping-history";
import type { Todo } from "../todos";
import type { ListWork, NewListInput, Repository } from "./types";

const now = () => new Date().toISOString();

type ListDoc = Omit<WishList, "id">;

/**
 * Firestore layout:
 *   lists/{listId}/wishes/{wishId}
 *   profiles/{uid}            (only people who opted in to being found)
 *   users/{uid}/savedLists/{listId}   ({ listId, savedAt }, lists this user bookmarked)
 *   users/{uid}/songTexts/{songId}    ({ lyrics, updatedAt }, song texts in "Andet"; uid "_special" = shared by special users)
 *   users/{uid}/todos/{todoId}        (old private todos, moved into a list when their owner opens /todo)
 *   shoppingLists/{secretId}          (a shared shopping or todo list with all its entries in one document, so checking for news is one read)
 *   shoppingLists/{secretId}/answers/{hash}   ({ at, answer }, given again when a program repeats a request within a day)
 *   listKeys/{hash of the secret}     ({ id, listId, name, createdAt, lastUsedAt }, keys that open one list through /api/v1)
 *   config/access             ({ special: { uid: true }, switches: { feature: boolean } }, chosen by the owner at /admin)
 *   config/funding            ({ tips: { "YYYY-MM": amount } })
 */
export class FirestoreRepository implements Repository {
  constructor(private readonly db: Firestore) {}

  private listRef(id: string) {
    return this.db.collection("lists").doc(id);
  }

  private wishRef(listId: string, wishId: string) {
    return this.listRef(listId).collection("wishes").doc(wishId);
  }

  private profileRef(uid: string) {
    return this.db.collection("profiles").doc(uid);
  }

  private savedCollection(uid: string) {
    return this.db.collection("users").doc(uid).collection("savedLists");
  }

  private savedRef(uid: string, listId: string) {
    return this.savedCollection(uid).doc(listId);
  }

  private songTexts(uid: string) {
    return this.db.collection("users").doc(uid).collection("songTexts");
  }

  private shopping(id: string) {
    return this.db.collection("shoppingLists").doc(id);
  }

  private listKey(secretHash: string) {
    return this.db.collection("listKeys").doc(secretHash);
  }

  private keysOf(listId: string) {
    return this.db.collection("listKeys").where("listId", "==", listId);
  }

  private siteAccess() {
    return this.db.collection("config").doc("access");
  }

  private todos(uid: string) {
    return this.db.collection("users").doc(uid).collection("todos");
  }

  private toList(id: string, data: FirebaseFirestore.DocumentData): WishList {
    return { id, ...(data as ListDoc) };
  }

  private toWish(listId: string, id: string, data: FirebaseFirestore.DocumentData): Wish {
    return { id, listId, ...withWishDefaults(data as Partial<WishFields>) };
  }

  async createList(ownerId: string, input: ListInput): Promise<WishList> {
    const timestamp = now();
    const id = newId();
    const doc: ListDoc = {
      ownerId,
      title: input.title,
      description: input.description,
      occasionDate: input.occasionDate,
      visibility: input.visibility,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    await this.listRef(id).create(doc);
    return { id, ...doc };
  }

  async getList(id: string): Promise<WishList | null> {
    const snapshot = await this.listRef(id).get();
    return snapshot.exists ? this.toList(id, snapshot.data()!) : null;
  }

  async listListsByOwner(ownerId: string): Promise<WishList[]> {
    const snapshot = await this.db.collection("lists").where("ownerId", "==", ownerId).get();
    return snapshot.docs
      .map((doc) => this.toList(doc.id, doc.data()))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async listPublicListsByOwner(ownerId: string): Promise<WishList[]> {
    const snapshot = await this.db
      .collection("lists")
      .where("ownerId", "==", ownerId)
      .where("visibility", "==", "public")
      .get();
    return snapshot.docs
      .map((doc) => this.toList(doc.id, doc.data()))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async updateList(id: string, patch: ListPatch): Promise<WishList | null> {
    const ref = this.listRef(id);
    return this.db.runTransaction(async (tx) => {
      const snapshot = await tx.get(ref);
      if (!snapshot.exists) return null;
      const updated: ListDoc = { ...(snapshot.data() as ListDoc), ...patch, updatedAt: now() };
      tx.set(ref, updated);
      return this.toList(id, updated);
    });
  }

  async deleteList(id: string): Promise<boolean> {
    const ref = this.listRef(id);
    const snapshot = await ref.get();
    if (!snapshot.exists) return false;
    await this.db.recursiveDelete(ref);
    return true;
  }

  async addWish(listId: string, input: WishCreate): Promise<Wish | null> {
    if (!(await this.listRef(listId).get()).exists) return null;
    const id = newId();
    const doc = newWishFields(input, now());
    await this.wishRef(listId, id).create(doc);
    return { id, listId, ...doc };
  }

  async getWish(listId: string, wishId: string): Promise<Wish | null> {
    const snapshot = await this.wishRef(listId, wishId).get();
    return snapshot.exists ? this.toWish(listId, wishId, snapshot.data()!) : null;
  }

  async listWishes(listId: string): Promise<Wish[]> {
    const snapshot = await this.listRef(listId).collection("wishes").orderBy("position").get();
    return snapshot.docs.map((doc) => this.toWish(listId, doc.id, doc.data()));
  }

  async updateWish(listId: string, wishId: string, patch: WishUpdate): Promise<Wish | null> {
    const ref = this.wishRef(listId, wishId);
    return this.db.runTransaction(async (tx) => {
      const snapshot = await tx.get(ref);
      if (!snapshot.exists) return null;
      const updated = applyWishUpdate(withWishDefaults(snapshot.data() as Partial<WishFields>), patch, now());
      tx.set(ref, updated);
      return { id: wishId, listId, ...updated };
    });
  }

  async deleteWish(listId: string, wishId: string): Promise<boolean> {
    const ref = this.wishRef(listId, wishId);
    return this.db.runTransaction(async (tx) => {
      const snapshot = await tx.get(ref);
      if (!snapshot.exists) return false;
      tx.delete(ref);
      return true;
    });
  }

  async reserveWish(
    listId: string,
    wishId: string,
    reservation: { reservedBy: string | null; tokenHash: string },
  ): Promise<ReserveResult> {
    const ref = this.wishRef(listId, wishId);
    return this.db.runTransaction(async (tx) => {
      const snapshot = await tx.get(ref);
      if (!snapshot.exists) return "not_found";
      if ((snapshot.data() as WishFields).reservation) return "already_reserved";
      const value: Reservation = { ...reservation, reservedAt: now() };
      tx.update(ref, { reservation: value });
      return "ok";
    });
  }

  async cancelReservation(listId: string, wishId: string, secret: string): Promise<CancelResult> {
    const ref = this.wishRef(listId, wishId);
    return this.db.runTransaction(async (tx) => {
      const snapshot = await tx.get(ref);
      if (!snapshot.exists) return "not_found";
      const reservation = (snapshot.data() as WishFields).reservation;
      if (!reservation) return "not_reserved";
      if (!secretMatches(secret, reservation.tokenHash)) return "forbidden";
      tx.update(ref, { reservation: null });
      return "ok";
    });
  }

  async getProfile(uid: string): Promise<Profile | null> {
    const snapshot = await this.profileRef(uid).get();
    return snapshot.exists ? toProfile(uid, snapshot.data() as ProfileDoc) : null;
  }

  async upsertProfile(uid: string, displayName: string): Promise<Profile> {
    const ref = this.profileRef(uid);
    return this.db.runTransaction(async (tx) => {
      const snapshot = await tx.get(ref);
      const existing = snapshot.exists ? (snapshot.data() as ProfileDoc) : undefined;
      const doc = newProfileDoc(displayName, existing?.createdAt, now());
      tx.set(ref, doc);
      return toProfile(uid, doc);
    });
  }

  async deleteProfile(uid: string): Promise<boolean> {
    const ref = this.profileRef(uid);
    return this.db.runTransaction(async (tx) => {
      const snapshot = await tx.get(ref);
      if (!snapshot.exists) return false;
      tx.delete(ref);
      return true;
    });
  }

  async searchProfiles(query: string, limit: number): Promise<Profile[]> {
    const normalized = normalizeName(query);
    if (!normalized) return [];

    const profiles = this.db.collection("profiles");
    const queries = [
      profiles
        .where("nameLower", ">=", normalized)
        .where("nameLower", "<=", `${normalized}\uf8ff`)
        .orderBy("nameLower")
        .limit(limit)
        .get(),
    ];
    // The start of any word in the name also matches (e.g. the surname).
    if (!normalized.includes(" ")) {
      queries.push(profiles.where("tokens", "array-contains", normalized).limit(limit).get());
    }

    const found = new Map<string, Profile>();
    for (const snapshot of await Promise.all(queries)) {
      for (const doc of snapshot.docs) found.set(doc.id, toProfile(doc.id, doc.data() as ProfileDoc));
    }
    return [...found.values()].sort(byName).slice(0, limit);
  }

  async saveList(uid: string, listId: string): Promise<SaveListResult> {
    const ref = this.savedRef(uid, listId);
    return this.db.runTransaction(async (tx) => {
      const [list, existing] = await Promise.all([tx.get(this.listRef(listId)), tx.get(ref)]);
      const blocked = saveBlockedReason(list.exists ? this.toList(listId, list.data()!) : null, uid);
      if (blocked) return blocked;
      if (existing.exists) return "ok";
      // The cap is best effort: two simultaneous saves can overshoot it by a few entries.
      const count = (await this.savedCollection(uid).count().get()).data().count;
      if (count >= MAX_SAVED_LISTS) return "limit_reached";
      tx.create(ref, { listId, savedAt: now() } satisfies SavedList);
      return "ok";
    });
  }

  async unsaveList(uid: string, listId: string): Promise<boolean> {
    const ref = this.savedRef(uid, listId);
    return this.db.runTransaction(async (tx) => {
      if (!(await tx.get(ref)).exists) return false;
      tx.delete(ref);
      return true;
    });
  }

  async isListSaved(uid: string, listId: string): Promise<boolean> {
    return (await this.savedRef(uid, listId).get()).exists;
  }

  async listSavedLists(uid: string): Promise<SavedListSummary[]> {
    const snapshot = await this.savedCollection(uid).limit(MAX_SAVED_LISTS).get();
    const entries = snapshot.docs.map((doc) => ({ ...(doc.data() as SavedList), listId: doc.id }));
    if (entries.length === 0) return [];

    const listSnapshots = await this.db.getAll(...entries.map((entry) => this.listRef(entry.listId)));
    const lists = new Map<string, WishList>();
    for (const doc of listSnapshots) if (doc.exists) lists.set(doc.id, this.toList(doc.id, doc.data()!));

    // Bookmarks to deleted lists are dropped. Private lists are only hidden, in case they are shared again.
    const gone = entries.filter((entry) => !lists.has(entry.listId));
    if (gone.length > 0) {
      const batch = this.db.batch();
      for (const entry of gone) batch.delete(this.savedRef(uid, entry.listId));
      await batch.commit().catch(() => undefined);
    }

    const visible = entries.filter((entry) => {
      const list = lists.get(entry.listId);
      return list !== undefined && list.visibility !== "private";
    });
    const ownerIds = [...new Set(visible.map((entry) => lists.get(entry.listId)!.ownerId))];
    const [profileSnapshots, counts] = await Promise.all([
      ownerIds.length > 0 ? this.db.getAll(...ownerIds.map((id) => this.profileRef(id))) : [],
      Promise.all(
        visible.map(async (entry) => {
          return (await this.listRef(entry.listId).collection("wishes").count().get()).data().count;
        }),
      ),
    ]);
    const names = new Map<string, string>();
    for (const doc of profileSnapshots) if (doc.exists) names.set(doc.id, (doc.data() as ProfileDoc).displayName);

    const summaries: SavedListSummary[] = [];
    visible.forEach((entry, index) => {
      const list = lists.get(entry.listId)!;
      const summary = toSavedSummary(entry, list, names.get(list.ownerId) ?? null, counts[index]);
      if (summary) summaries.push(summary);
    });
    return summaries.sort(bySavedAtDesc);
  }

  async getSongTexts(uid: string): Promise<Record<string, string>> {
    const snapshot = await this.songTexts(uid).get();
    return Object.fromEntries(snapshot.docs.map((doc) => [doc.id, (doc.data() as { lyrics: string }).lyrics]));
  }

  async setSongText(uid: string, songId: string, lyrics: string | null): Promise<void> {
    const ref = this.songTexts(uid).doc(songId);
    if (lyrics === null) await ref.delete();
    else await ref.set({ lyrics, updatedAt: now() });
  }

  async addTodos(uid: string, texts: string[]): Promise<Todo[]> {
    const batch = this.db.batch();
    const added = newTodoDocs(texts, now()).map((doc) => {
      const id = newId();
      batch.create(this.todos(uid).doc(id), doc);
      return toTodo(id, doc);
    });
    await batch.commit();
    return added;
  }

  async moveTodosToList(uid: string, title: string): Promise<void> {
    if ((await this.todos(uid).limit(1).get()).empty) return;
    const ref = this.shopping(newSecret());
    await this.db.runTransaction(async (tx) => {
      // Read again inside the transaction: another tab may have moved them in the meantime.
      const { docs } = await tx.get(this.todos(uid));
      if (docs.length === 0) return;
      const input = todosAsList(docs.map((doc) => [doc.id, doc.data() as TodoDoc]), title);
      tx.create(ref, newShoppingDoc(uid, input, now()));
      for (const doc of docs) tx.delete(doc.ref);
    });
  }

  async createShoppingList(ownerId: string, input: NewListInput): Promise<ShoppingList> {
    const id = newSecret();
    const doc = newShoppingDoc(ownerId, input, now());
    await this.shopping(id).create(doc);
    return { id, ...doc };
  }

  async getShoppingList(id: string): Promise<ShoppingList | null> {
    const snapshot = await this.shopping(id).get();
    return snapshot.exists ? { id, ...withShoppingDefaults(snapshot.data() as ShoppingDoc) } : null;
  }

  async listShoppingLists(uid: string): Promise<ShoppingList[]> {
    // Sorted here rather than in the query, which would need a composite index.
    const snapshot = await this.db.collection("shoppingLists").where("members", "array-contains", uid).get();
    return snapshot.docs
      .map((doc) => ({ id: doc.id, ...withShoppingDefaults(doc.data() as ShoppingDoc) }))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async changeShoppingList(id: string, change: (entries: ShoppingEntry[]) => ShoppingEntry[] | null): Promise<ShoppingList | "refused" | null> {
    const ref = this.shopping(id);
    return this.db.runTransaction(async (tx) => {
      const snapshot = await tx.get(ref);
      if (!snapshot.exists) return null;
      const doc = withShoppingDefaults(snapshot.data() as ShoppingDoc);
      const next = changedShoppingDoc(doc, change, now());
      if (!next) return "refused";
      if (next !== doc) tx.update(ref, this.entriesPatch(next));
      return { id, ...next };
    });
  }

  private entriesPatch({ entries, history, version, updatedAt }: ShoppingDoc) {
    return { entries, version, updatedAt, ...(history && { history }) };
  }

  async workOnShoppingList<T>(id: string, work: ListWork<T>, onceKey?: string): Promise<T | null> {
    const ref = this.shopping(id);
    const answers = ref.collection("answers");
    const result = await this.db.runTransaction(async (tx) => {
      const [snapshot, kept] = await Promise.all([tx.get(ref), onceKey ? tx.get(answers.doc(onceKey)) : null]);
      if (!snapshot.exists) return null;
      const old = kept?.data() as { at: string; answer: string } | undefined;
      if (old && Date.parse(old.at) > Date.now() - ANSWER_KEPT_MS) return { answer: JSON.parse(old.answer) as T };
      const doc = withShoppingDefaults(snapshot.data() as ShoppingDoc);
      const { next, answer } = workedShoppingDoc(id, doc, work, now());
      if (next !== doc) tx.update(ref, this.entriesPatch(next));
      if (onceKey) tx.set(answers.doc(onceKey), { at: now(), answer: JSON.stringify(answer) });
      return { answer };
    });
    if (result && onceKey) await this.deleteOldAnswers(id).catch(() => undefined);
    return result && result.answer;
  }

  private async deleteOldAnswers(id: string) {
    const before = new Date(Date.now() - ANSWER_KEPT_MS).toISOString();
    const { docs } = await this.shopping(id).collection("answers").where("at", "<", before).limit(100).get();
    if (docs.length === 0) return;
    const batch = this.db.batch();
    for (const doc of docs) batch.delete(doc.ref);
    await batch.commit();
  }

  async updateShoppingList(id: string, patch: { title?: string; link?: LinkAccess }): Promise<ShoppingList | null> {
    return this.replaceList(id, (doc) => touched(doc, patch, now()));
  }

  async setListPerson(id: string, uid: string, person: ListPerson | null): Promise<ShoppingList | null> {
    return this.replaceList(id, (doc) => withPerson(doc, uid, person, now()));
  }

  private async replaceList(id: string, change: (doc: ShoppingDoc) => ShoppingDoc): Promise<ShoppingList | null> {
    const ref = this.shopping(id);
    return this.db.runTransaction(async (tx) => {
      const snapshot = await tx.get(ref);
      if (!snapshot.exists) return null;
      const next = change(withShoppingDefaults(snapshot.data() as ShoppingDoc));
      tx.set(ref, next);
      return { id, ...next };
    });
  }

  async joinShoppingList(id: string, uid: string): Promise<void> {
    await this.shopping(id).update({ members: FieldValue.arrayUnion(uid) });
  }

  async deleteShoppingList(id: string): Promise<void> {
    const { docs } = await this.keysOf(id).get();
    await Promise.all(docs.map((doc) => doc.ref.delete()));
    await this.db.recursiveDelete(this.shopping(id));
  }

  async createListKey(listId: string, name: string, secretHash: string): Promise<ListKey | "full" | null> {
    return this.db.runTransaction(async (tx) => {
      const [snapshot, keys] = await Promise.all([tx.get(this.shopping(listId)), tx.get(this.keysOf(listId))]);
      if (!snapshot.exists) return null;
      if (keys.size >= MAX_LIST_KEYS) return "full";
      const key: ListKeyDoc = { id: newId(), listId, name, createdAt: now(), lastUsedAt: null };
      const list = snapshot.data() as ShoppingDoc;
      tx.create(this.listKey(secretHash), key);
      if (!list.history) tx.update(snapshot.ref, { history: historyFrom(list.entries, list.createdAt) });
      return toListKey(key);
    });
  }

  async listListKeys(listId: string): Promise<ListKey[]> {
    const { docs } = await this.keysOf(listId).get();
    return docs.map((doc) => toListKey(doc.data() as ListKeyDoc)).sort(byCreatedAt);
  }

  async revokeListKey(listId: string, keyId: string): Promise<void> {
    await this.db.runTransaction(async (tx) => {
      const [snapshot, { docs }] = await Promise.all([tx.get(this.shopping(listId)), tx.get(this.keysOf(listId))]);
      const gone = docs.filter((doc) => (doc.data() as ListKeyDoc).id === keyId);
      for (const doc of gone) tx.delete(doc.ref);
      if (snapshot.exists && gone.length === docs.length) tx.update(snapshot.ref, { history: FieldValue.delete() });
    });
  }

  async findListKey(secretHash: string): Promise<(ListKey & { listId: string }) | null> {
    const snapshot = await this.listKey(secretHash).get();
    return snapshot.exists ? (snapshot.data() as ListKeyDoc) : null;
  }

  async setListKeyUsed(secretHash: string, at: string): Promise<void> {
    // `update` fails when the key was revoked in the meantime, so it can never come back.
    await this.listKey(secretHash).update({ lastUsedAt: at });
  }

  async getSiteAccess(): Promise<SiteAccess> {
    const data = (await this.siteAccess().get()).data() as { special?: Record<string, true>; switches?: SiteAccess["switches"] } | undefined;
    return { special: Object.keys(data?.special ?? {}), switches: data?.switches ?? {} };
  }

  async setSpecialUser(uid: string, special: boolean): Promise<void> {
    await this.siteAccess().set({ special: { [uid]: special ? true : FieldValue.delete() } }, { merge: true });
  }

  async setFeature(feature: Feature, on: boolean): Promise<void> {
    await this.siteAccess().set({ switches: { [feature]: on } }, { merge: true });
  }

  async getTips(): Promise<TipsByMonth> {
    const snapshot = await this.db.collection("config").doc("funding").get();
    return ((snapshot.data() as { tips?: TipsByMonth } | undefined)?.tips ?? {}) as TipsByMonth;
  }

  async setTip(month: string, amount: number): Promise<void> {
    await this.db.collection("config").doc("funding").set({ tips: { [month]: amount } }, { merge: true });
  }
}
