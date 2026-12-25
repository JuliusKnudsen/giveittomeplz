import { amazonProductId, cleanProductUrl, isAmazonLink } from "./amazon";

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

/** Grounded answers link through Google's redirect service instead of straight to the shop. */
export function isGoogleRedirect(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "vertexaisearch.cloud.google.com";
  } catch {
    return false;
  }
}

/** Sites that list other shops' prices. A wish should link to the shop itself. */
const NOT_A_SHOP = /(^|\.)(google\.[a-z.]+|pricerunner\.[a-z.]+|idealo\.[a-z.]+|prisjagt\.[a-z]+|kelkoo\.[a-z.]+)$/;
const TRACKING_PARAM = /^(utm_\w+|gclid|gbraid|wbraid|fbclid|msclkid|srsltid)$/i;

/**
 * The link a wish can switch to when the owner picks an offer, or null when only the price can be used: no link, a
 * comparison site, a shop's front page (the product is gone) or the link the wish already has.
 */
export function replacementLink(offerUrl: string | null, currentUrl: string | null, seenOn: string | null = null): string | null {
  if (!offerUrl || isGoogleRedirect(offerUrl)) return null;
  let url: URL;
  try {
    url = new URL(offerUrl);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (NOT_A_SHOP.test(url.hostname) || (seenOn && (url.hostname === seenOn || url.hostname.endsWith(`.${seenOn}`)))) return null;
  if (isAmazonLink(offerUrl) && !amazonProductId(offerUrl)) return null;
  if (url.pathname === "/" && !url.search) return null;

  for (const name of [...url.searchParams.keys()]) if (TRACKING_PARAM.test(name)) url.searchParams.delete(name);
  const link = cleanProductUrl(url.toString());
  if (link.length > 2000 || link === cleanProductUrl(currentUrl?.trim() ?? "")) return null;
  return link;
}

/** "www.proshop.dk/Hovedtelefoner/…" – a link as people read it. */
export const readableLink = (value: string) => value.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
