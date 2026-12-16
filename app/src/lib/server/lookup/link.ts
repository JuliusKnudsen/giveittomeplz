import "server-only";
import type { PriceInfo } from "@/lib/domain";
import { extractLinkInfo, type LinkInfo } from "./extract";
import { safeFetchText } from "../net/safe-fetch";

export interface LinkLookup extends LinkInfo {
  /** Host of the page the data came from, e.g. "elgiganten.dk". */
  store: string;
  finalUrl: string;
}

/** Reads title, image and price from a product page. Throws UnsafeUrlError / FetchFailedError. */
export async function lookupLink(url: string, fetchText: typeof safeFetchText = safeFetchText): Promise<LinkLookup> {
  const page = await fetchText(url);
  const info = extractLinkInfo(page.text, page.url);
  return { ...info, store: new URL(page.url).hostname.replace(/^www\./, ""), finalUrl: page.url };
}

/** Best-effort price refresh for a wish whose owner asked to keep the price up to date from the link. */
export async function linkPriceUpdate(
  url: string,
  fetchText: typeof safeFetchText = safeFetchText,
): Promise<{ price: number; priceInfo: PriceInfo } | null> {
  try {
    const found = await lookupLink(url, fetchText);
    if (found.price === null) return null;
    return {
      price: found.price,
      priceInfo: { source: "link", store: found.store, sourceUrl: url, checkedAt: new Date().toISOString() },
    };
  } catch {
    // A shop that is down or blocks us must never stop someone from saving a wish.
    return null;
  }
}
