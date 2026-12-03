import { useSyncExternalStore } from "react";

const KEY = "giveittomeplz:reservations";
const EVENT = "giveittomeplz:reservations-changed";

type Store = Record<string, string>;

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(EVENT, callback);
  };
}

const getSnapshot = () => window.localStorage.getItem(KEY) ?? "{}";
const getServerSnapshot = () => "{}";

function read(): Store {
  try {
    return JSON.parse(getSnapshot()) as Store;
  } catch {
    return {};
  }
}

const keyFor = (listId: string, wishId: string) => `${listId}:${wishId}`;

/** Reservation tokens live only in the reserver's browser; they are the only way to undo a reservation. */
export function saveReservationToken(listId: string, wishId: string, token: string) {
  window.localStorage.setItem(KEY, JSON.stringify({ ...read(), [keyFor(listId, wishId)]: token }));
  window.dispatchEvent(new Event(EVENT));
}

export function removeReservationToken(listId: string, wishId: string) {
  const store = read();
  delete store[keyFor(listId, wishId)];
  window.localStorage.setItem(KEY, JSON.stringify(store));
  window.dispatchEvent(new Event(EVENT));
}

export function useReservationTokens(listId: string): Record<string, string> {
  const raw = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  let store: Store = {};
  try {
    store = JSON.parse(raw) as Store;
  } catch {
    // ignore corrupt storage
  }
  const prefix = `${listId}:`;
  return Object.fromEntries(
    Object.entries(store)
      .filter(([key]) => key.startsWith(prefix))
      .map(([key, token]) => [key.slice(prefix.length), token]),
  );
}
