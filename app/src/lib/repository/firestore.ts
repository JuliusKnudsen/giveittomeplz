import type { Firestore } from "firebase-admin/firestore";
import { newId, secretMatches } from "../ids";
import type {
  CancelResult,
  ListInput,
  ListPatch,
  Reservation,
  ReserveResult,
  Wish,
  WishInput,
  WishList,
  WishPatch,
} from "../domain";
import type { Repository } from "./types";

const now = () => new Date().toISOString();

type ListDoc = Omit<WishList, "id">;
type WishDoc = Omit<Wish, "id" | "listId">;

/** Firestore layout: lists/{listId} with a wishes/{wishId} subcollection. */
export class FirestoreRepository implements Repository {
  constructor(private readonly db: Firestore) {}

  private listRef(id: string) {
    return this.db.collection("lists").doc(id);
  }

  private wishRef(listId: string, wishId: string) {
    return this.listRef(listId).collection("wishes").doc(wishId);
  }

  private toList(id: string, data: FirebaseFirestore.DocumentData): WishList {
    return { id, ...(data as ListDoc) };
  }

  private toWish(listId: string, id: string, data: FirebaseFirestore.DocumentData): Wish {
    const doc = data as WishDoc;
    return { id, listId, ...doc, reservation: doc.reservation ?? null };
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

  async addWish(listId: string, input: WishInput): Promise<Wish | null> {
    if (!(await this.listRef(listId).get()).exists) return null;
    const timestamp = now();
    const id = newId();
    const doc: WishDoc = {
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

  async updateWish(listId: string, wishId: string, patch: WishPatch): Promise<Wish | null> {
    const ref = this.wishRef(listId, wishId);
    return this.db.runTransaction(async (tx) => {
      const snapshot = await tx.get(ref);
      if (!snapshot.exists) return null;
      const updated: WishDoc = { ...(snapshot.data() as WishDoc), ...patch, updatedAt: now() };
      tx.set(ref, updated);
      return this.toWish(listId, wishId, updated);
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
      if ((snapshot.data() as WishDoc).reservation) return "already_reserved";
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
      const reservation = (snapshot.data() as WishDoc).reservation;
      if (!reservation) return "not_reserved";
      if (!secretMatches(secret, reservation.tokenHash)) return "forbidden";
      tx.update(ref, { reservation: null });
      return "ok";
    });
  }
}
