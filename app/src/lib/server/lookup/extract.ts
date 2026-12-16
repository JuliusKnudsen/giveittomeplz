export interface LinkInfo {
  title: string | null;
  imageUrl: string | null;
  price: number | null;
  currency: string | null;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity[0] === "#") {
      const code = entity[1].toLowerCase() === "x" ? Number.parseInt(entity.slice(2), 16) : Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : match;
    }
    return ENTITIES[entity.toLowerCase()] ?? match;
  });
}

/** Parses "1299", "1299.00", "1.299,00", "1,299.00" and "1 299,50". Returns null for anything else. */
export function parsePrice(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") return Number.isFinite(raw) && raw >= 0 ? raw : null;

  const cleaned = raw.replace(/[^\d.,]/g, "");
  if (!/\d/.test(cleaned)) return null;

  const lastComma = cleaned.lastIndexOf(",");
  const lastDot = cleaned.lastIndexOf(".");
  let normalized: string;
  if (lastComma >= 0 && lastDot >= 0) {
    // Whichever comes last is the decimal separator.
    const decimal = lastComma > lastDot ? "," : ".";
    const thousands = decimal === "," ? "." : ",";
    normalized = cleaned.split(thousands).join("").replace(decimal, ".");
  } else if (lastComma >= 0) {
    // "1299,50" is a decimal comma; "1,299" is a thousands comma.
    normalized = /,\d{1,2}$/.test(cleaned) && cleaned.indexOf(",") === lastComma ? cleaned.replace(",", ".") : cleaned.replace(/,/g, "");
  } else {
    // Schema.org requires a decimal point, so a lone dot is a decimal point.
    normalized = cleaned;
  }
  const value = Number(normalized);
  return Number.isFinite(value) && value >= 0 && value < 10_000_000 ? value : null;
}

function attribute(tag: string, name: string): string | null {
  const match = new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(tag);
  const value = match ? (match[2] ?? match[3] ?? match[4]) : null;
  return value === null || value === undefined ? null : decodeEntities(value);
}

/** Looks up <meta property|name|itemprop="key" content="..."> regardless of attribute order. */
function metaContent(html: string, keys: string[]): string | null {
  const wanted = new Set(keys.map((key) => key.toLowerCase()));
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const key = (attribute(tag, "property") ?? attribute(tag, "name") ?? attribute(tag, "itemprop"))?.toLowerCase();
    if (key && wanted.has(key)) {
      const content = attribute(tag, "content");
      if (content?.trim()) return content.trim();
    }
  }
  return null;
}

type Json = unknown;

function asArray<T>(value: T | T[] | undefined | null): T[] {
  return value === undefined || value === null ? [] : Array.isArray(value) ? value : [value];
}

function typesOf(node: Record<string, Json>): string[] {
  return asArray(node["@type"] as string | string[] | undefined).map((type) => String(type).toLowerCase());
}

/** Walks JSON-LD (including @graph) and yields every object. */
function* walk(node: Json, depth = 0): Generator<Record<string, Json>> {
  if (depth > 8 || node === null || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const item of node) yield* walk(item, depth + 1);
    return;
  }
  const object = node as Record<string, Json>;
  yield object;
  for (const value of Object.values(object)) yield* walk(value, depth + 1);
}

function offerPrices(offers: Json): { price: number; currency: string | null }[] {
  const results: { price: number; currency: string | null }[] = [];
  for (const offer of asArray(offers as Record<string, Json> | Record<string, Json>[])) {
    if (!offer || typeof offer !== "object") continue;
    const spec = (offer.priceSpecification ?? {}) as Record<string, Json>;
    const price = parsePrice((offer.price ?? offer.lowPrice ?? (asArray(spec as Json)[0] as Record<string, Json> | undefined)?.price) as string | number);
    const currency = (offer.priceCurrency ?? spec.priceCurrency ?? null) as string | null;
    if (price !== null) results.push({ price, currency: currency ? String(currency).toUpperCase() : null });
    // Offers can be nested in an AggregateOffer.
    if (offer.offers) results.push(...offerPrices(offer.offers));
  }
  return results;
}

function firstImage(value: Json): string | null {
  for (const item of asArray(value as Json)) {
    if (typeof item === "string") return item;
    if (item && typeof item === "object" && typeof (item as Record<string, Json>).url === "string") {
      return (item as Record<string, string>).url;
    }
  }
  return null;
}

function resolveUrl(value: string | null, base: string): string | null {
  if (!value) return null;
  try {
    const url = new URL(value, base);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

const clip = (value: string | null, max: number) => (value ? value.replace(/\s+/g, " ").trim().slice(0, max) || null : null);

/** Pulls product details from a page's structured data and Open Graph tags. Pure, so it is easy to test. */
export function extractLinkInfo(html: string, pageUrl: string): LinkInfo {
  let title: string | null = null;
  let image: string | null = null;
  let offers: { price: number; currency: string | null }[] = [];

  const scripts = html.matchAll(/<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi);
  for (const [, body] of scripts) {
    let data: Json;
    try {
      data = JSON.parse(decodeEntities(body.trim()));
    } catch {
      continue;
    }
    for (const node of walk(data)) {
      if (!typesOf(node).some((type) => type === "product" || type === "productgroup")) continue;
      title ??= typeof node.name === "string" ? node.name : null;
      image ??= firstImage(node.image);
      offers = offers.concat(offerPrices(node.offers));
    }
  }

  const metaPrice = parsePrice(metaContent(html, ["product:price:amount", "og:price:amount", "price"]));
  const metaCurrency = metaContent(html, ["product:price:currency", "og:price:currency", "pricecurrency"]);
  if (metaPrice !== null) offers.push({ price: metaPrice, currency: metaCurrency ? metaCurrency.toUpperCase() : null });

  // Prefer a DKK offer; among those, the lowest. Offers in other currencies are not converted.
  const hostIsDanish = (() => {
    try {
      return new URL(pageUrl).hostname.endsWith(".dk");
    } catch {
      return false;
    }
  })();
  const usable = offers.filter((offer) => (offer.currency ?? (hostIsDanish ? "DKK" : null)) === "DKK");
  const best = usable.sort((a, b) => a.price - b.price)[0];
  const other = offers.find((offer) => offer.currency && offer.currency !== "DKK");

  title = clip(metaContent(html, ["og:title", "twitter:title"]) ?? title ?? /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? null, 150);
  const imageUrl = resolveUrl(metaContent(html, ["og:image", "og:image:url", "twitter:image"]) ?? image, pageUrl);

  return {
    title: title ? decodeEntities(title) : null,
    imageUrl: imageUrl && imageUrl.length <= 2000 ? imageUrl : null,
    price: best ? best.price : null,
    currency: best ? "DKK" : (other?.currency ?? null),
  };
}
