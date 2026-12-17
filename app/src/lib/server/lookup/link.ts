import "server-only";
import type { PriceInfo } from "@/lib/domain";
import { aiConfigured } from "../ai/gemini";
import { readPriceWithAi } from "./ai-price";
import { extractLinkInfo, type LinkInfo } from "./extract";
import { safeFetchText } from "../net/safe-fetch";

export interface LinkLookup extends LinkInfo {
  /** Host of the page the data came from, e.g. "elgiganten.dk". */
  store: string;
  finalUrl: string;
  /** "link" = read from the page's own data, "ai" = picked out of the page text by AI. Null when there is no price. */
  priceSource: "link" | "ai" | null;
}

type PriceReader = (html: string) => Promise<number | null>;

const CACHE_MS = 10 * 60_000;
const CACHE_MAX = 200;
const cache = new Map<string, { at: number; value: LinkLookup }>();

/** Product pages are looked up once when a link is pasted and again on save; the second lookup should be free. */
export function clearLinkCache() {
  cache.clear();
}

/**
 * Reads title, image and price from a product page. When the page has no machine-readable price and AI is
 * configured, AI picks the price out of the visible text. Throws UnsafeUrlError / FetchFailedError.
 */
export async function lookupLink(
  url: string,
  fetchText: typeof safeFetchText = safeFetchText,
  readPrice: PriceReader | null = aiConfigured() ? readPriceWithAi : null,
): Promise<LinkLookup> {
  const cached = cache.get(url);
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.value;

  const page = await fetchText(url);
  const info = extractLinkInfo(page.text, page.url);
  let price = info.price;
  let priceSource: LinkLookup["priceSource"] = price !== null ? "link" : null;

  // A price in another currency is left for the owner to type, so AI is only asked when nothing at all was found.
  if (price === null && info.currency === null && readPrice) {
    price = await readPrice(page.text);
    if (price !== null) priceSource = "ai";
  }

  const value: LinkLookup = {
    ...info,
    price,
    priceSource,
    store: new URL(page.url).hostname.replace(/^www\./, ""),
    finalUrl: page.url,
  };
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
  cache.set(url, { at: Date.now(), value });
  return value;
}

/** Best-effort price for a wish whose price is automatic. Null when nothing could be read. */
export async function linkPriceUpdate(
  url: string,
  fetchText: typeof safeFetchText = safeFetchText,
  readPrice?: PriceReader | null,
): Promise<{ price: number; priceInfo: PriceInfo } | null> {
  try {
    const found = await lookupLink(url, fetchText, readPrice);
    if (found.price === null || found.priceSource === null) return null;
    return {
      price: found.price,
      priceInfo: { source: found.priceSource, store: found.store, sourceUrl: url, checkedAt: new Date().toISOString() },
    };
  } catch {
    // A shop that is down or blocks us must never stop someone from saving a wish.
    return null;
  }
}
