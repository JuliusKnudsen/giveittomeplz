export interface ComparableOffer {
  store: string;
  price: number;
  url: string | null;
}

export const isAmazonDe = (offer: ComparableOffer) => /(^|\.)amazon\.de(\/|$)/i.test(offer.url ?? "") || /^amazon\.de$/i.test(offer.store.trim());

/** How much cheaper an offer is than the current price, in whole kroner; null unless it is at least 1 kr. cheaper. */
export function savingVersus(currentPrice: number | null, offerPrice: number): number | null {
  if (currentPrice === null || !Number.isFinite(currentPrice) || currentPrice <= 0) return null;
  const saving = Math.round(currentPrice - offerPrice);
  return saving >= 1 ? saving : null;
}

/** An offer far below the current price is more likely a different product, edition or a misread than a real bargain. */
export const SUSPICIOUS_RATIO = 0.8;

export function suspiciouslyLow(currentPrice: number | null, offerPrice: number): boolean {
  return currentPrice !== null && Number.isFinite(currentPrice) && currentPrice > 0 && offerPrice < currentPrice * SUSPICIOUS_RATIO;
}

/** The cheapest offer that beats the current price, if any. Suspiciously low offers are never headlined as savings. */
export function bestSaving<T extends ComparableOffer>(offers: T[], currentPrice: number | null): { offer: T; saving: number } | null {
  let best: { offer: T; saving: number } | null = null;
  for (const offer of offers) {
    if (suspiciouslyLow(currentPrice, offer.price)) continue;
    const saving = savingVersus(currentPrice, offer.price);
    if (saving !== null && (!best || saving > best.saving)) best = { offer, saving };
  }
  return best;
}

/** Whether a new search is worth offering: the same inputs are never searched twice in a row. */
export function shouldCompare(key: string | null, lastKey: string | null): key is string {
  return key !== null && key !== lastKey;
}

/** One key per product + link, so editing the price field never invites a new (paid) search. A link is optional. */
export function compareKey(title: string, url: string | null): string | null {
  const name = title.replace(/\s+/g, " ").trim();
  return name.length >= 3 ? `${name.toLowerCase()}|${url ?? ""}` : null;
}
