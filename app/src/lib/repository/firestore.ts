import type { Firestore } from "firebase-admin/firestore";
import { newId, secretMatches } from "../ids";
import { normalizeName } from "../domain";
import type {
  CancelResult,
  ListInput,
  ListPatch,
  Profile,
  Reservation,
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
  toProfile,
  withWishDefaults,
  type ProfileDoc,
  type WishFields,
} from "./shared";
import type { Repository } from "./types";

const now = () => new Date().toISOString();

type ListDoc = Omit<WishList, "id">;

/**
 * Firestore layout:
 *   lists/{listId}/wishes/{wishId}
 *   profiles/{uid}            (only people who opted in to being found)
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

  async getTips(): Promise<TipsByMonth> {
    const snapshot = await this.db.collection("config").doc("funding").get();
    return ((snapshot.data() as { tips?: TipsByMonth } | undefined)?.tips ?? {}) as TipsByMonth;
  }

  async setTip(month: string, amount: number): Promise<void> {
    await this.db.collection("config").doc("funding").set({ tips: { [month]: amount } }, { merge: true });
  }
}
