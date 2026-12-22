import type { PriceInfo } from "./domain";

/** An automatic price older than this is read again from the shop's page when someone opens the list. */
export const PRICE_STALE_MS = 24 * 60 * 60 * 1000;

/** After a failed or rejected refresh the same wish is left alone for this long. */
export const PRICE_RETRY_BACKOFF_MS = 6 * 60 * 60 * 1000;

/** A refreshed price outside this band of the old one is treated as a misread and ignored. */
export const PRICE_SANITY_MIN_RATIO = 0.3;
export const PRICE_SANITY_MAX_RATIO = 3;

/** The part of a wish that decides whether its price may be refreshed automatically. */
export interface RefreshableWish {
  autoPrice: boolean;
  url: string | null;
  price: number | null;
  priceInfo: PriceInfo | null;
}

/**
 * True for a wish whose price was set automatically (never typed by the owner) and is old enough to refresh.
 * A price the owner typed has source "manual" and is never touched.
 */
export function isPriceStale(wish: RefreshableWish, now: number): boolean {
  if (!wish.autoPrice || !wish.url || !wish.priceInfo) return false;
  if (wish.priceInfo.source !== "link" && wish.priceInfo.source !== "ai") return false;
  const checked = Date.parse(wish.priceInfo.checkedAt);
  return Number.isFinite(checked) && now - checked > PRICE_STALE_MS;
}

/** Whether a freshly read price is believable compared with the one it would replace. */
export function isSaneRefresh(oldPrice: number | null, newPrice: number): boolean {
  if (!Number.isFinite(newPrice) || newPrice <= 0) return false;
  if (oldPrice === null || oldPrice <= 0) return true;
  const ratio = newPrice / oldPrice;
  return ratio >= PRICE_SANITY_MIN_RATIO && ratio <= PRICE_SANITY_MAX_RATIO;
}
