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
import type { Feature, SiteAccess } from "../features";
import type { LinkAccess, ListKey, ListKind, ListPerson, ShoppingEntry, ShoppingList } from "../shopping";
import type { Todo } from "../todos";

export interface NewListInput {
  kind: ListKind;
  title: string;
  entries: ShoppingEntry[];
  link: LinkAccess;
}

/**
 * A change to a list that also gives an answer, written from the list as it is after the change. It may run more than once, and
 * throws to change nothing.
 */
export type ListWork<T> = (list: ShoppingList, timestamp: string) => { entries: ShoppingEntry[]; answer: (after: ShoppingList) => T };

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

  /** Todos from before todo lists could be shared. Nothing adds to them any more, except the tests. */
  addTodos(uid: string, texts: string[]): Promise<Todo[]>;
  /** Moves them all into a new private todo list, in one step, so nothing is lost or doubled. Does nothing when there are none. */
  moveTodosToList(uid: string, title: string): Promise<void>;

  /** Shared lists. The id is a secret that can give access, so it is longer than other ids. */
  createShoppingList(ownerId: string, input: NewListInput): Promise<ShoppingList>;
  getShoppingList(id: string): Promise<ShoppingList | null>;
  /** Lists of both kinds that the user made, joined or was added to, latest change first. */
  listShoppingLists(uid: string): Promise<ShoppingList[]>;
  /** Atomic, so two people never overwrite each other. `change` returns the new entries, or null to refuse. */
  changeShoppingList(id: string, change: (entries: ShoppingEntry[]) => ShoppingEntry[] | null): Promise<ShoppingList | "refused" | null>;
  /**
   * The same for outside programs. With a `onceKey`, the first answer is kept for a day and given again without doing anything.
   * Null when the list does not exist.
   */
  workOnShoppingList<T>(id: string, work: ListWork<T>, onceKey?: string): Promise<T | null>;
  updateShoppingList(id: string, patch: { title?: string; link?: LinkAccess }): Promise<ShoppingList | null>;
  /** Adds a person, changes what they may do, or removes them (null). */
  setListPerson(id: string, uid: string, person: ListPerson | null): Promise<ShoppingList | null>;
  joinShoppingList(id: string, uid: string): Promise<void>;
  /** Its keys, history and kept answers go with it. */
  deleteShoppingList(id: string): Promise<void>;

  /** Keys for outside programs. The first one starts the list's history, and when the last is revoked the history is deleted. */
  createListKey(listId: string, name: string, secretHash: string): Promise<ListKey | "full" | null>;
  listListKeys(listId: string): Promise<ListKey[]>;
  revokeListKey(listId: string, keyId: string): Promise<void>;
  findListKey(secretHash: string): Promise<(ListKey & { listId: string }) | null>;
  setListKeyUsed(secretHash: string, at: string): Promise<void>;

  /** Who the owner made special users, and which of their pages are switched off. */
  getSiteAccess(): Promise<SiteAccess>;
  setSpecialUser(uid: string, special: boolean): Promise<void>;
  setFeature(feature: Feature, on: boolean): Promise<void>;

  /** Tips received per month, entered by the site owner. */
  getTips(): Promise<TipsByMonth>;
  setTip(month: string, amount: number): Promise<void>;
}
