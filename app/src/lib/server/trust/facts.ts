import type { SiteFact } from "@/lib/domain";

/** Only the top of a page is scanned: footers with legal links are usually well inside this. */
export const MAX_SCANNED_CHARS = 600_000;
/** Below this much visible text the page is most likely rendered by JavaScript and its footer is not in the HTML. */
const MIN_READABLE_TEXT = 300;
const MAX_TAG_LENGTH = 2000;
const SKIPPED_ELEMENTS = new Set(["script", "style", "noscript", "svg", "template"]);

export interface PageContent {
  /** Visible text, lower-cased. */
  text: string;
  /** href values of all links, lower-cased. */
  hrefs: string[];
}

/**
 * Single linear pass over HTML that collects visible text and link targets. It deliberately avoids
 * backtracking regexes over the whole document, since the page is untrusted.
 */
export function readPage(html: string): PageContent {
  const source = html.slice(0, MAX_SCANNED_CHARS);
  const text: string[] = [];
  const hrefs: string[] = [];
  const tagEnd = /[<>]/g;
  let position = 0;

  while (position < source.length) {
    const open = source.indexOf("<", position);
    if (open < 0) {
      text.push(source.slice(position));
      break;
    }
    text.push(source.slice(position, open), " ");

    if (source.startsWith("<!--", open)) {
      const end = source.indexOf("-->", open + 4);
      position = end < 0 ? source.length : end + 3;
      continue;
    }

    // The next "<" or ">" decides: a tag must close before another one opens, which keeps the scan linear.
    tagEnd.lastIndex = open + 1;
    const close = tagEnd.exec(source)?.index ?? -1;
    if (close < 0 || source[close] === "<" || close - open > MAX_TAG_LENGTH) {
      position = open + 1;
      continue;
    }

    const tag = source.slice(open + 1, close);
    const name = /^\/?([a-z][a-z0-9]*)/i.exec(tag)?.[1]?.toLowerCase() ?? "";
    position = close + 1;

    if (!tag.startsWith("/") && SKIPPED_ELEMENTS.has(name)) {
      const closing = new RegExp(`</${name}`, "gi");
      closing.lastIndex = position;
      position = closing.exec(source)?.index ?? source.length;
      continue;
    }
    if (name === "a" && !tag.startsWith("/")) {
      const href = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i.exec(tag);
      const value = href?.[1] ?? href?.[2] ?? href?.[3];
      if (value) hrefs.push(value.trim().toLowerCase());
    }
  }

  const flat = text
    .join("")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .toLowerCase();
  return { text: flat, hrefs };
}

/** A link target or the visible text must match; `textPattern` is stricter where the bare word is common prose. */
function mentions(page: PageContent, hrefPattern: RegExp, textPattern: RegExp = hrefPattern): boolean {
  return page.hrefs.some((href) => hrefPattern.test(href)) || textPattern.test(page.text);
}

const CONTACT_PATTERN = /kontakt|contact|kundeservice|customer[ -]service|kundenservice/;
const EMAIL_PATTERN = /[a-z0-9._%+-]{1,64}@[a-z0-9-]{1,63}(?:\.[a-z0-9-]{1,63}){1,4}/;
const TERMS_HREF = /handelsbetingelser|salgsbetingelser|vilk(?:år|aar|%c3%a5r)|terms|betingelser|conditions|agb\b/;
const TERMS_TEXT = /handelsbetingelser|salgsbetingelser|vilkår|betingelser|terms (?:of|and|&)|conditions of sale|\bagb\b/;
const RETURNS_PATTERN = /retur|fortrydelse|returns?\b|refund|withdrawal|widerruf|rückgabe/;
const PRIVACY_PATTERN = /privatliv|persondata|privacy|cookiepolitik|datenschutz|databeskyttelse/;
const ABOUT_HREF = /om-os|omos|about|ueber-uns|uber-uns/;
const ABOUT_TEXT = /\bom os\b|\babout us\b|\büber uns\b/;
const DISCOUNT_PATTERNS = [
  /(?<![\d.,])-\s?(?:[7-9]\d)\s?%/g,
  /(?<![\d.,])(?:[7-9]\d)\s?%\s?(?:rabat|off|discount|afslag)/g,
  /(?:spar|save|rabat|up to|op til)\s{0,3}(?:[7-9]\d)\s?%/g,
];
const TRUST_MARKS: [RegExp, string][] = [
  [/e-?mærket|e-?maerket|emaerket/, "e-mærket"],
  [/trustpilot/, "Trustpilot"],
  [/trusted ?shops/, "Trusted Shops"],
  [/verified by visa/, "Verified by Visa"],
];
const MIN_DISCOUNT_CLAIMS = 3;

const STORES_HREF = /butikker|find-?butik|butiksfinder|store-?locator|\/stores?\b|varehus|showroom/;
const STORES_TEXT = /vores butikker|find (?:en |din )?butik|butiksfinder|åbningstider|fysiske butikker|besøg (?:os|vores)|our stores|store locator|opening hours|showroom/;
// A Danish street address followed by postcode and town, e.g. "Hovedvejen 12, 2100 københavn". Every part is bounded.
const ADDRESS_PATTERN = /\b[a-zæøå]{3,25}(?:vej|gade|allé|alle|vænge|stræde|torv|plads|boulevard|park|have)\s\d{1,3}[a-z]?\b[^0-9]{0,12}\b\d{4}\s[a-zæøå]{3,20}/;

/** Danish company numbers have 8 digits with a modulus-11 check digit, which filters out random numbers. */
export function validCvr(digits: string): boolean {
  if (!/^\d{8}$/.test(digits)) return false;
  const weights = [2, 7, 6, 5, 4, 3, 2, 1];
  return weights.reduce((sum, weight, index) => sum + weight * Number(digits[index]), 0) % 11 === 0;
}

export function findCvr(text: string): string | null {
  for (const match of text.matchAll(/cvr[^0-9]{0,15}(\d{2} ?\d{2} ?\d{2} ?\d{2})(?!\d)/g)) {
    const digits = match[1].replace(/ /g, "");
    if (validCvr(digits)) return digits;
  }
  return null;
}

function countDiscountClaims(text: string): number {
  return DISCOUNT_PATTERNS.reduce((total, pattern) => total + (text.match(pattern)?.length ?? 0), 0);
}

/** Facts that can be read from a product page's HTML. Each one is independent of the others. */
export function pageFacts(html: string): SiteFact[] {
  const page = readPage(html);
  if (page.text.length < MIN_READABLE_TEXT) return [{ key: "pageNotReadable", tone: "neutral" }];

  const facts: SiteFact[] = [];
  const hasContact =
    page.hrefs.some((href) => href.startsWith("mailto:") || href.startsWith("tel:")) ||
    mentions(page, CONTACT_PATTERN) ||
    EMAIL_PATTERN.test(page.text);
  facts.push(hasContact ? { key: "hasContact", tone: "good" } : { key: "noContact", tone: "bad" });
  facts.push(mentions(page, TERMS_HREF, TERMS_TEXT) ? { key: "hasTerms", tone: "good" } : { key: "noTerms", tone: "bad" });
  facts.push(mentions(page, RETURNS_PATTERN) ? { key: "hasReturns", tone: "good" } : { key: "noReturns", tone: "bad" });
  facts.push(mentions(page, PRIVACY_PATTERN) ? { key: "hasPrivacy", tone: "good" } : { key: "noPrivacy", tone: "neutral" });
  if (mentions(page, ABOUT_HREF, ABOUT_TEXT)) facts.push({ key: "hasAbout", tone: "good" });

  // Real-world presence is a plus. Its absence says nothing: many honest shops are online only.
  if (mentions(page, STORES_HREF, STORES_TEXT)) facts.push({ key: "hasStores", tone: "good" });
  else if (ADDRESS_PATTERN.test(page.text)) facts.push({ key: "hasAddress", tone: "good" });

  const cvr = findCvr(page.text);
  if (cvr) facts.push({ key: "hasCvr", tone: "good", params: { cvr } });

  const marks = TRUST_MARKS.filter(([pattern]) => pattern.test(page.text)).map(([, label]) => label);
  if (marks.length > 0) facts.push({ key: "hasTrustMark", tone: "good", params: { marks: marks.join(", ") } });

  if (countDiscountClaims(page.text) >= MIN_DISCOUNT_CLAIMS) facts.push({ key: "extremeDiscounts", tone: "bad" });
  return facts;
}

export const RISKY_TLDS: ReadonlySet<string> = new Set(["top", "xyz", "shop", "store", "icu", "click", "buzz", "cyou", "rest", "sbs", "vip", "monster"]);

/** True when the public suffix (the part after the shop's name) is one of the cheap TLDs often used by throwaway shops. */
export function isRiskyTld(publicSuffix: string | null): boolean {
  const last = publicSuffix?.split(".").pop()?.toLowerCase();
  return last !== undefined && RISKY_TLDS.has(last);
}

export function httpsFact(finalUrl: string): SiteFact {
  return finalUrl.toLowerCase().startsWith("https:") ? { key: "https", tone: "good" } : { key: "noHttps", tone: "bad" };
}
