import { z } from "zod";
import { translatorFor } from "@/lib/i18n/server";
import { authenticate } from "@/lib/server/auth";
import { json, parseBody, problem, unauthorized } from "@/lib/server/http";
import { CheapestFailedError, cheapestConfigured, findCheapest } from "@/lib/server/lookup/cheapest";
import { hit, limited } from "@/lib/server/rate-limit";

const schema = z.object({
  title: z.string().trim().min(1).max(150),
  url: z.string().trim().max(2000).nullish(),
  // Google's Gemini API terms require users to be adults, so the person must say so.
  confirmAdult: z.literal(true),
});

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Asks Gemini with Google Search grounding for the lowest prices. The answer is returned only to the
 * person who asked and is never stored, as Google's grounding terms require.
 */
export async function POST(request: Request) {
  const user = await authenticate(request);
  const { t } = translatorFor(request);
  if (!user) return unauthorized(request);
  if (!cheapestConfigured()) return problem(501, "not_configured", t("api.notConfigured"));

  // The form searches by itself once a link is entered, so the hourly allowance is generous; the daily ceiling guards the bill.
  const blocked = limited(request, "lookup-cheapest", 40, 60 * 60_000, user.uid);
  if (blocked) return blocked;
  // Searches cost money, so there is also a daily ceiling for the whole site (per server instance).
  const dailyLimit = Number(process.env.GEMINI_DAILY_LIMIT ?? 300) || 300;
  if (!hit("lookup-cheapest-global", dailyLimit, DAY_MS).ok) {
    return problem(429, "daily_limit", t("api.dailyLimit"));
  }

  const body = await parseBody(request, schema);
  if ("response" in body) return body.response;

  try {
    const result = await findCheapest({ title: body.data.title, productUrl: body.data.url || null });
    const response = json(result);
    response.headers.set("cache-control", "no-store");
    return response;
  } catch (error) {
    if (error instanceof CheapestFailedError) return problem(502, "search_failed", t("api.searchFailed"));
    throw error;
  }
}
