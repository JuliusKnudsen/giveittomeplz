import "server-only";
import { parse } from "tldts";
import { isAmazonLink } from "@/lib/amazon";
import type { SiteCheck, SiteFact } from "@/lib/domain";
import { aiConfigured, askGemini } from "../ai/gemini";
import { parsePublicUrl, safeFetchText, UnsafeUrlError } from "../net/safe-fetch";
import { domainAgeFor, type dkWhois } from "./domain-age";
import { httpsFact, isRiskyTld, pageFacts } from "./facts";
import { isKnownRetailer } from "./retailers";
import { scoreFacts } from "./score";
import { writeSummary } from "./wording";

const CACHE_MS = 24 * 60 * 60_000;
const CACHE_MAX = 500;
const PAGE_TIMEOUT_MS = 6000;
/** Time budget for collecting facts; the optional AI wording comes on top of it. */
const FACTS_BUDGET_MS = 8000;

export interface SiteCheckDeps {
  fetchText?: typeof safeFetchText;
  /** Used for the RDAP lookup only. */
  fetchImpl?: typeof fetch;
  /** Used for the .dk whois lookup only. */
  whoisImpl?: typeof dkWhois;
  /** AI wording of the findings. Defaults to Gemini when a key is configured; null turns it off. */
  askImpl?: typeof askGemini | null;
  now?: () => number;
}

const cache = new Map<string, { at: number; value: SiteCheck }>();
const inflight = new Map<string, Promise<SiteCheck>>();

export function clearSiteCheckCache() {
  cache.clear();
  inflight.clear();
}

const unknownAge: SiteFact = { key: "domainAgeUnknown", tone: "neutral" };

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<T>((resolve) => {
    timer = setTimeout(() => resolve(fallback), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

const hostOf = (hostname: string) => hostname.replace(/^www\./, "").toLowerCase();
const registrableOf = (hostname: string) => parse(hostname, { allowPrivateDomains: true });

async function readProductPage(url: string, fetchText: typeof safeFetchText): Promise<{ url: string; html: string } | null> {
  try {
    const page = await fetchText(url, { timeoutMs: PAGE_TIMEOUT_MS });
    return { url: page.url, html: page.text };
  } catch (error) {
    // A shop on a blocked address is a bad link; anything else just means we could not read the page.
    if (error instanceof UnsafeUrlError) throw error;
    return null;
  }
}

async function collect(rawUrl: string, deps: SiteCheckDeps, cacheKey: string): Promise<SiteCheck> {
  const now = deps.now ?? Date.now;
  const startedAt = now();
  const url = parsePublicUrl(rawUrl);
  const inputInfo = registrableOf(url.hostname);
  // Amazon does not allow automated reading of its pages; it is a known retailer, so the check does without.
  const unreadable = isAmazonLink(rawUrl);

  const ageForInput = domainAgeFor(inputInfo.domain, now(), deps.fetchImpl, deps.whoisImpl);
  const [page, inputAge] = await Promise.all([
    unreadable ? null : withTimeout(readProductPage(url.toString(), deps.fetchText ?? safeFetchText), FACTS_BUDGET_MS - 2000, null),
    ageForInput,
  ]);

  // A shortened or affiliate link can lead to another shop. The shop that is actually reached is the one we assess.
  const finalUrl = page ? new URL(page.url) : url;
  const finalInfo = page ? registrableOf(finalUrl.hostname) : inputInfo;
  const sameShop = finalInfo.domain === inputInfo.domain;
  const age = sameShop
    ? inputAge
    : await withTimeout(
        domainAgeFor(finalInfo.domain, now(), deps.fetchImpl, deps.whoisImpl),
        Math.max(1000, FACTS_BUDGET_MS - (now() - startedAt)),
        unknownAge,
      );

  const facts: SiteFact[] = [];
  if (isKnownRetailer(finalInfo.domain)) facts.push({ key: "knownRetailer", tone: "good" });
  facts.push(age, httpsFact(finalUrl.toString()));
  if (isRiskyTld(finalInfo.publicSuffix)) facts.push({ key: "riskyTld", tone: "bad" });
  facts.push(...(page ? pageFacts(page.html) : [{ key: "pageUnreachable", tone: "neutral" } as SiteFact]));

  const level = scoreFacts(facts);
  const host = hostOf(finalUrl.hostname);
  const askImpl = deps.askImpl === undefined ? (aiConfigured() ? askGemini : null) : deps.askImpl;
  const summary = askImpl ? await writeSummary(host, level, facts, askImpl) : null;
  const check: SiteCheck = { level, host, checkedAt: new Date(now()).toISOString(), facts, summary };

  // Failed page reads are probably temporary, and redirecting links belong to the shop they lead to, not to the link host.
  if ((page || unreadable) && sameShop) {
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
    cache.set(cacheKey, { at: now(), value: check });
  }
  return check;
}

/**
 * Best-effort assessment of the shop behind a product link, built from facts we collect ourselves (never from
 * Google-grounded AI output). Throws UnsafeUrlError for links that must not be fetched; everything else degrades to
 * "unknown" facts.
 */
export async function checkSite(rawUrl: string, deps: SiteCheckDeps = {}): Promise<SiteCheck> {
  const now = deps.now ?? Date.now;
  const key = hostOf(parsePublicUrl(rawUrl).hostname);

  const cached = cache.get(key);
  if (cached && now() - cached.at < CACHE_MS) return cached.value;
  const running = inflight.get(key);
  if (running) return running;

  const promise = collect(rawUrl, deps, key).finally(() => inflight.delete(key));
  inflight.set(key, promise);
  return promise;
}

/** For routes that save a wish: the check, or null when it could not be made for any reason. */
export async function siteCheckForUrl(rawUrl: string, deps?: SiteCheckDeps): Promise<SiteCheck | null> {
  try {
    return await checkSite(rawUrl, deps);
  } catch {
    return null;
  }
}
