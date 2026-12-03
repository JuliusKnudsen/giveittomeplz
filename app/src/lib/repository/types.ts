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

/**
 * The only way the rest of the app talks to storage. Swap the implementation
 * (memory, Firestore, later Postgres) without touching routes or UI.
 */
export interface Repository {
  createList(ownerId: string, input: ListInput): Promise<WishList>;
  getList(id: string): Promise<WishList | null>;
  listListsByOwner(ownerId: string): Promise<WishList[]>;
  updateList(id: string, patch: ListPatch): Promise<WishList | null>;
  /** Deletes the list and all of its wishes. */
  deleteList(id: string): Promise<boolean>;

  addWish(listId: string, input: WishInput): Promise<Wish | null>;
  getWish(listId: string, wishId: string): Promise<Wish | null>;
  listWishes(listId: string): Promise<Wish[]>;
  updateWish(listId: string, wishId: string, patch: WishPatch): Promise<Wish | null>;
  deleteWish(listId: string, wishId: string): Promise<boolean>;

  /** Atomic: exactly one caller can reserve a given wish. */
  reserveWish(
    listId: string,
    wishId: string,
    reservation: { reservedBy: string | null; tokenHash: string },
  ): Promise<ReserveResult>;
  cancelReservation(listId: string, wishId: string, secret: string): Promise<CancelResult>;
}
