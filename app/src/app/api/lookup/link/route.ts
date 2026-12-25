import { z } from "zod";
import { isAmazonShortLink } from "@/lib/amazon";
import { translatorFor } from "@/lib/i18n/server";
import { authenticate } from "@/lib/server/auth";
import { json, parseBody, problem, unauthorized } from "@/lib/server/http";
import { lookupLink } from "@/lib/server/lookup/link";
import { FetchFailedError, UnsafeUrlError } from "@/lib/server/net/safe-fetch";
import { limited } from "@/lib/server/rate-limit";

const schema = z.object({ url: z.string().trim().min(1).max(2000) });

/** Reads title, image and price from a product link the signed-in creator pasted. */
export async function POST(request: Request) {
  const user = await authenticate(request);
  if (!user) return unauthorized(request);
  const blocked = limited(request, "lookup-link", 20, 60_000, user.uid);
  if (blocked) return blocked;

  const body = await parseBody(request, schema);
  if ("response" in body) return body.response;

  try {
    const { title, imageUrl, price, priceSource, currency, store, unreadable, finalUrl } = await lookupLink(body.data.url);
    // Amazon's share links are replaced by the product link they stand for; other links stay exactly as pasted.
    const url = isAmazonShortLink(body.data.url) ? finalUrl : null;
    return json({ info: { title, imageUrl, price, priceSource, currency, store, unreadable, url } });
  } catch (error) {
    const { t } = translatorFor(request);
    if (error instanceof UnsafeUrlError) return problem(400, "unsafe_url", t("api.unsafeUrl"));
    if (error instanceof FetchFailedError) return problem(502, "fetch_failed", t("api.fetchFailed"));
    throw error;
  }
}
