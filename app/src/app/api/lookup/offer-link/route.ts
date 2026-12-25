import { z } from "zod";
import { isGoogleRedirect } from "@/lib/price-compare";
import { authenticate } from "@/lib/server/auth";
import { json, parseBody, unauthorized } from "@/lib/server/http";
import { resolveRedirect } from "@/lib/server/net/safe-fetch";
import { limited } from "@/lib/server/rate-limit";

const schema = z.object({ url: z.string().trim().min(1).max(4000) });

/**
 * Finds the shop's own address behind the one offer the owner chose to use. Offers link through Google's redirect
 * service, which is not a link worth saving. Only that redirect is read: the shop's page is not opened, and nothing is
 * stored or logged here (Google's terms forbid collecting links; the owner may keep the single offer they picked).
 */
export async function POST(request: Request) {
  const user = await authenticate(request);
  if (!user) return unauthorized(request);
  const blocked = limited(request, "lookup-offer-link", 20, 60_000, user.uid);
  if (blocked) return blocked;

  const body = await parseBody(request, schema);
  if ("response" in body) return body.response;

  // Anything that goes wrong means "no usable link", and the owner can still use the price.
  const url = isGoogleRedirect(body.data.url) ? await resolveRedirect(body.data.url, isGoogleRedirect).catch(() => null) : null;
  const response = json({ url });
  response.headers.set("cache-control", "no-store");
  return response;
}
