import "server-only";
import type { PriceInfo, Wish } from "@/lib/domain";
import { isPriceStale, isSaneRefresh, PRICE_RETRY_BACKOFF_MS } from "@/lib/price-refresh";
import type { Repository } from "@/lib/repository/types";
import { linkPriceUpdate } from "./link";

/** At most this many wishes are refreshed per call, and this many at a time, so one list view stays cheap. */
export const MAX_REFRESH_PER_CALL = 8;
const CONCURRENCY = 3;

type PriceLookup = (url: string, allowAi: boolean) => Promise<{ price: number; priceInfo: PriceInfo } | null>;

/** Reads the price from the shop's page. A price that was found by AI may be refreshed by AI; every other price never calls AI. */
const defaultLookup: PriceLookup = (url, allowAi) => linkPriceUpdate(url, undefined, allowAi ? undefined : null);

/** Last attempt per wish (this instance only). Failed attempts are not retried for a while, so a broken shop is not hammered. */
const attempts = new Map<string, number>();
const MAX_ATTEMPTS_TRACKED = 5_000;

/** A list opened by many people at once is refreshed once, not once per visitor. */
const running = new Map<string, Promise<number>>();

export function resetRefreshState() {
  attempts.clear();
  running.clear();
}

function recentlyAttempted(wishId: string, now: number): boolean {
  const last = attempts.get(wishId);
  return last !== undefined && now - last < PRICE_RETRY_BACKOFF_MS;
}

function noteAttempt(wishId: string, now: number) {
  if (attempts.size >= MAX_ATTEMPTS_TRACKED) attempts.clear();
  attempts.set(wishId, now);
}

async function refreshOne(repository: Repository, listId: string, wish: Wish, lookup: PriceLookup, now: number): Promise<boolean> {
  noteAttempt(wish.id, now);
  if (!wish.url) return false;

  const found = await lookup(wish.url, wish.priceInfo?.source === "ai");
  if (!found || !isSaneRefresh(wish.price, found.price)) return false;

  // The owner may have edited the wish while the shop was being read; never overwrite a price they just chose.
  const current = await repository.getWish(listId, wish.id);
  if (!current || !current.autoPrice || current.url !== wish.url || !isPriceStale(current, now)) return false;

  await repository.updateWish(listId, wish.id, { price: found.price, priceInfo: found.priceInfo });
  return true;
}

/**
 * Re-reads the price of every wish on a list whose automatic price is more than a day old. Returns how many prices
 * were updated. Never throws for a shop that is down or answers oddly: the old price simply stays.
 */
export function refreshStalePrices(
  repository: Repository,
  listId: string,
  { lookup = defaultLookup, now = Date.now() }: { lookup?: PriceLookup; now?: number } = {},
): Promise<number> {
  const existing = running.get(listId);
  if (existing) return existing;

  const job = (async () => {
    const stale = (await repository.listWishes(listId))
      .filter((wish) => isPriceStale(wish, now) && !recentlyAttempted(wish.id, now))
      .slice(0, MAX_REFRESH_PER_CALL);

    let updated = 0;
    const queue = [...stale];
    await Promise.all(
      Array.from({ length: Math.min(CONCURRENCY, queue.length) }, async () => {
        for (let wish = queue.shift(); wish; wish = queue.shift()) {
          try {
            if (await refreshOne(repository, listId, wish, lookup, now)) updated += 1;
          } catch {
            // One misbehaving shop must not stop the others.
          }
        }
      }),
    );
    return updated;
  })().finally(() => running.delete(listId));

  running.set(listId, job);
  return job;
}
