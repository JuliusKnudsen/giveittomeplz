/**
 * Amazon links. Amazon answers automated page requests with an error page and asks for prior agreement, so this app
 * never requests Amazon product pages. Everything here works on the link itself.
 */

const STORE_HOST = /^(?:[a-z0-9-]+\.)*(amazon\.(?:com|de|co\.uk|se|nl|fr|it|es|pl|ie|ca|in|co\.jp|sg|ae|sa|eg|com\.(?:be|au|br|mx|tr)))$/;
const SHORT_HOSTS: ReadonlySet<string> = new Set(["amzn.to", "amzn.eu", "amzn.asia", "a.co"]);
const PRODUCT_PATH = /\/(?:dp|gp\/product|gp\/aw\/d|exec\/obidos\/asin)\/(?:product\/)?([a-z0-9]{10})(?:[/?]|$)/i;

function parse(value: string): URL | null {
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url : null;
  } catch {
    return null;
  }
}

/** The storefront, e.g. "amazon.de", or null for every other site (including look-alikes such as amazon.de.evil.com). */
export function amazonStore(value: string): string | null {
  const host = parse(value)?.hostname.toLowerCase();
  return (host && STORE_HOST.exec(host)?.[1]) || null;
}

/** Amazon's own link shorteners, used by the share button in its app. */
export function isAmazonShortLink(value: string): boolean {
  const host = parse(value)?.hostname.toLowerCase().replace(/^www\./, "");
  return host !== undefined && SHORT_HOSTS.has(host);
}

export const isAmazonLink = (value: string) => amazonStore(value) !== null || isAmazonShortLink(value);

/** Amazon's product number, e.g. "B0CZXM4HD8". */
export function amazonProductId(value: string): string | null {
  if (!amazonStore(value)) return null;
  return PRODUCT_PATH.exec(parse(value)?.pathname ?? "")?.[1].toUpperCase() ?? null;
}

/**
 * Turns any Amazon product link into its short, permanent form without tracking, e.g. https://www.amazon.de/dp/B0CZXM4HD8.
 * All other links are returned unchanged.
 */
export function cleanProductUrl(value: string): string {
  const store = amazonStore(value);
  const id = amazonProductId(value);
  return store && id ? `https://www.${store}/dp/${id}` : value;
}

/** The product name some Amazon links carry (".../Sony-WH-1000XM5-Headphones/dp/B0..."), or null. */
export function amazonTitle(value: string): string | null {
  if (!amazonStore(value)) return null;
  const slug = /^\/(?:-\/[a-z]{2}(?:-[a-z]{2})?\/)?([^/]+)\/dp\//i.exec(parse(value)?.pathname ?? "")?.[1];
  if (!slug || slug === "-") return null;
  try {
    const title = decodeURIComponent(slug).replace(/[-+_\s]+/g, " ").trim().slice(0, 150);
    return title.length >= 3 ? title : null;
  } catch {
    return null;
  }
}
