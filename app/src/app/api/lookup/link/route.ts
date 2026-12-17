import { z } from "zod";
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
    const { title, imageUrl, price, priceSource, currency, store } = await lookupLink(body.data.url);
    return json({ info: { title, imageUrl, price, priceSource, currency, store } });
  } catch (error) {
    const { t } = translatorFor(request);
    if (error instanceof UnsafeUrlError) return problem(400, "unsafe_url", t("api.unsafeUrl"));
    if (error instanceof FetchFailedError) return problem(502, "fetch_failed", t("api.fetchFailed"));
    throw error;
  }
}
