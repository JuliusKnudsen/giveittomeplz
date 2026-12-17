import "server-only";
import { translatorFor } from "@/lib/i18n/server";
import { problem } from "./http";

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 10_000;

/**
 * Fixed-window counter held in this instance's memory. It is best-effort protection against
 * scraping and abuse (each Cloud Run instance counts separately), not a hard global limit.
 */
export function hit(key: string, limit: number, windowMs: number, nowMs = Date.now()) {
  if (buckets.size > MAX_BUCKETS) {
    for (const [k, bucket] of buckets) if (bucket.resetAt <= nowMs) buckets.delete(k);
    if (buckets.size > MAX_BUCKETS) buckets.clear();
  }

  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= nowMs) {
    bucket = { count: 0, resetAt: nowMs + windowMs };
    buckets.set(key, bucket);
  }
  bucket.count += 1;
  return {
    ok: bucket.count <= limit,
    retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - nowMs) / 1000)),
  };
}

export function resetRateLimits() {
  buckets.clear();
}

/**
 * Best guess at the caller's IP. Proxies append the address they saw to X-Forwarded-For, so
 * the entry that can be trusted is counted from the right (TRUSTED_PROXY_HOPS, default 1).
 */
export function clientKey(request: Request): string {
  const hops = Math.max(1, Number(process.env.TRUSTED_PROXY_HOPS ?? 1) || 1);
  const parts = (request.headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  return parts[parts.length - hops] ?? "unknown";
}

/** Returns a 429 response when the caller is over the limit, otherwise null. */
export function limited(request: Request, name: string, limit: number, windowMs: number, identity?: string): Response | null {
  const result = hit(`${name}:${identity ?? clientKey(request)}`, limit, windowMs);
  if (result.ok) return null;
  const response = problem(429, "rate_limited", translatorFor(request).t("api.rateLimited"));
  response.headers.set("retry-after", String(result.retryAfterSeconds));
  return response;
}
