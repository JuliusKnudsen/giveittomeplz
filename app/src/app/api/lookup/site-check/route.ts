import { z } from "zod";
import { translatorFor } from "@/lib/i18n/server";
import { authenticate } from "@/lib/server/auth";
import { json, parseBody, problem, unauthorized } from "@/lib/server/http";
import { UnsafeUrlError } from "@/lib/server/net/safe-fetch";
import { limited } from "@/lib/server/rate-limit";
import { checkSite } from "@/lib/server/trust";

const schema = z.object({ url: z.string().trim().min(1).max(2000) });

/** Assesses the shop behind a product link the signed-in creator pasted, for a preview before saving. */
export async function POST(request: Request) {
  const user = await authenticate(request);
  if (!user) return unauthorized(request);
  const blocked = limited(request, "lookup-site-check", 10, 60_000, user.uid);
  if (blocked) return blocked;

  const body = await parseBody(request, schema);
  if ("response" in body) return body.response;

  try {
    return json({ check: await checkSite(body.data.url) });
  } catch (error) {
    if (error instanceof UnsafeUrlError) return problem(400, "unsafe_url", translatorFor(request).t("api.unsafeUrl"));
    throw error;
  }
}
