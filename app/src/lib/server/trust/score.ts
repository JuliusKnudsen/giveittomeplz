import type { SiteFact, SiteLevel } from "@/lib/domain";

const POINTS: Record<string, number> = {
  knownRetailer: 4,
  domainEstablished: 2,
  domainAge: 1,
  domainNew: -2,
  domainVeryNew: -4,
  https: 1,
  hasContact: 1,
  noContact: -2,
  hasTerms: 1,
  noTerms: -1,
  hasReturns: 1,
  noReturns: -1,
  hasPrivacy: 0.5,
  hasAbout: 0.5,
  hasStores: 2,
  hasAddress: 1,
  hasCvr: 2,
  hasTrustMark: 1,
  extremeDiscounts: -3,
  riskyTld: -2,
};

const GOOD_AT = 5;
const BAD_AT = -4;

/**
 * Turns the collected facts into a traffic light. It leans towards "caution" when there is little to go on:
 * "bad" needs several real red flags, and "good" needs a known retailer or an old, documented shop.
 */
export function scoreFacts(facts: SiteFact[]): SiteLevel {
  const keys = new Set(facts.map((fact) => fact.key));
  const has = (key: string) => keys.has(key);
  const badCount = facts.filter((fact) => fact.tone === "bad").length;

  if (has("noHttps")) return "bad";
  if (has("knownRetailer") && badCount === 0) return "good";

  // A long-lived domain or a well-known retailer is not called "bad" just because our reading of its page found
  // little: big shops often build their pages with JavaScript, so missing contact details are weak evidence there.
  const trustedHistory = has("knownRetailer") || has("domainEstablished");
  const youngDomain = has("domainVeryNew") || has("domainNew");
  if (
    (has("domainVeryNew") && !has("hasCvr")) ||
    (has("extremeDiscounts") && (youngDomain || has("riskyTld"))) ||
    (has("noContact") && has("noTerms") && !trustedHistory)
  ) {
    return "bad";
  }

  if (has("pageUnreachable") && has("domainAgeUnknown")) return "caution";

  const points = facts.reduce((sum, fact) => sum + (POINTS[fact.key] ?? 0), 0);
  const documented = has("domainEstablished") || has("domainAge") || has("hasCvr");
  if (points <= BAD_AT && badCount >= 2 && !trustedHistory) return "bad";
  if (points >= GOOD_AT && !youngDomain && documented) return "good";
  return "caution";
}
