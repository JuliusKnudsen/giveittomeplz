import type {
  CancelResult,
  ListInput,
  ListPatch,
  Profile,
  ReserveResult,
  SaveListResult,
  SavedListSummary,
  TipsByMonth,
  Wish,
  WishCreate,
  WishList,
  WishUpdate,
} from "../domain";
import type { ShoppingEntry, ShoppingList } from "../shopping";
import type { Todo } from "../todos";

/**
 * The only way the rest of the app talks to storage. Swap the implementation
 * (memory, Firestore, later Postgres) without touching routes or UI.
 */
export interface Repository {
  createList(ownerId: string, input: ListInput): Promise<WishList>;
  getList(id: string): Promise<WishList | null>;
  listListsByOwner(ownerId: string): Promise<WishList[]>;
  /** Lists the owner chose to show on their profile (visibility "public"). */
  listPublicListsByOwner(ownerId: string): Promise<WishList[]>;
  updateList(id: string, patch: ListPatch): Promise<WishList | null>;
  /** Deletes the list and all of its wishes. */
  deleteList(id: string): Promise<boolean>;

  addWish(listId: string, input: WishCreate): Promise<Wish | null>;
  getWish(listId: string, wishId: string): Promise<Wish | null>;
  listWishes(listId: string): Promise<Wish[]>;
  updateWish(listId: string, wishId: string, patch: WishUpdate): Promise<Wish | null>;
  deleteWish(listId: string, wishId: string): Promise<boolean>;

  /** Atomic: exactly one caller can reserve a given wish. */
  reserveWish(
    listId: string,
    wishId: string,
    reservation: { reservedBy: string | null; tokenHash: string },
  ): Promise<ReserveResult>;
  cancelReservation(listId: string, wishId: string, secret: string): Promise<CancelResult>;

  /** Profiles exist only for people who opted in to being found by name. */
  getProfile(uid: string): Promise<Profile | null>;
  upsertProfile(uid: string, displayName: string): Promise<Profile>;
  deleteProfile(uid: string): Promise<boolean>;
  /** Matches the start of the full name, or the start of any word in it. Results are sorted by name. */
  searchProfiles(query: string, limit: number): Promise<Profile[]>;

  /**
   * Bookmarks another person's list. Idempotent. Own and private lists are refused, and an
   * account can hold at most MAX_SAVED_LISTS bookmarks.
   */
  saveList(uid: string, listId: string): Promise<SaveListResult>;
  unsaveList(uid: string, listId: string): Promise<boolean>;
  isListSaved(uid: string, listId: string): Promise<boolean>;
  /**
   * Newest first. Lists that were deleted or have become private are skipped (deleted ones are
   * also cleaned up), so the result may be shorter than what is stored.
   */
  listSavedLists(uid: string): Promise<SavedListSummary[]>;

  /** Song texts added on the page ("Andet"), by song id. `uid` is a user or the name of the shared set. */
  getSongTexts(uid: string): Promise<Record<string, string>>;
  /** Null removes the text. */
  setSongText(uid: string, songId: string, lyrics: string | null): Promise<void>;

  /** A user's private todos, in the order they were added. */
  listTodos(uid: string): Promise<Todo[]>;
  addTodos(uid: string, texts: string[]): Promise<Todo[]>;
  setTodoDone(uid: string, id: string, done: boolean): Promise<Todo | null>;
  deleteTodo(uid: string, id: string): Promise<void>;

  /** Shared lists. The id is a secret that gives access, so it is longer than other ids. */
  createShoppingList(ownerId: string, title: string, entries: ShoppingEntry[]): Promise<ShoppingList>;
  getShoppingList(id: string): Promise<ShoppingList | null>;
  /** Lists the user made or joined, latest change first. */
  listShoppingLists(uid: string): Promise<ShoppingList[]>;
  /** Atomic, so two people never overwrite each other. `change` returns the new entries, or null to refuse. */
  changeShoppingList(id: string, change: (entries: ShoppingEntry[]) => ShoppingEntry[] | null): Promise<ShoppingList | "refused" | null>;
  renameShoppingList(id: string, title: string): Promise<ShoppingList | null>;
  joinShoppingList(id: string, uid: string): Promise<void>;
  deleteShoppingList(id: string): Promise<void>;

  /** Tips received per month, entered by the site owner. */
  getTips(): Promise<TipsByMonth>;
  setTip(month: string, amount: number): Promise<void>;
}
