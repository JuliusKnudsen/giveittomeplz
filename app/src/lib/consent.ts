/** Bump when the purposes change, so everyone is asked again. */
export const CONSENT_VERSION = 1;
export const CONSENT_KEY = "giveittomeplz:consent";
/** Consent is asked for again after this long. */
export const CONSENT_MAX_AGE_DAYS = 365;

export interface Consent {
  version: number;
  analytics: boolean;
  decidedAt: string;
}

export function serializeConsent(analytics: boolean, now = new Date()): string {
  const consent: Consent = { version: CONSENT_VERSION, analytics, decidedAt: now.toISOString() };
  return JSON.stringify(consent);
}

/** Reads a stored decision. Anything missing, malformed, outdated or expired counts as "not decided". */
export function parseConsent(raw: string | null | undefined, now = new Date()): Consent | null {
  if (!raw) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!value || typeof value !== "object") return null;
  const { version, analytics, decidedAt } = value as Record<string, unknown>;
  if (version !== CONSENT_VERSION || typeof analytics !== "boolean" || typeof decidedAt !== "string") return null;

  const decided = Date.parse(decidedAt);
  if (!Number.isFinite(decided)) return null;
  const ageMs = now.getTime() - decided;
  if (ageMs < 0 || ageMs > CONSENT_MAX_AGE_DAYS * 24 * 60 * 60 * 1000) return null;
  return { version, analytics, decidedAt };
}

/** Names of Google Analytics cookies in a document.cookie string (_ga, _ga_XXXX, _gid, _gat...). */
export function analyticsCookieNames(cookieString: string): string[] {
  return cookieString
    .split(";")
    .map((part) => part.split("=")[0].trim())
    .filter((name) => /^(_ga|_gid|_gat|_gcl_)/.test(name));
}

/** Host plus every parent domain that could own a cookie, e.g. www.a.dk -> www.a.dk, a.dk. */
export function cookieDomains(hostname: string): string[] {
  const parts = hostname.split(".");
  if (parts.length <= 1 || /^\d+(\.\d+){3}$/.test(hostname)) return [hostname];
  const domains = [hostname];
  for (let i = 1; i < parts.length - 1; i++) domains.push(parts.slice(i).join("."));
  return domains;
}
