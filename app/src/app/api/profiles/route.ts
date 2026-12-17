import { MIN_SEARCH_LENGTH, normalizeName } from "@/lib/domain";
import { translatorFor } from "@/lib/i18n/server";
import { getRepository } from "@/lib/repository";
import { limited } from "@/lib/server/rate-limit";
import { json, problem } from "@/lib/server/http";

const MAX_QUERY_LENGTH = 50;
const MAX_RESULTS = 20;

/** Public name search. Only people who opted in have a profile, and only their name is returned. */
export async function GET(request: Request) {
  const blocked = limited(request, "profile-search", 30, 60_000);
  if (blocked) return blocked;

  const { t } = translatorFor(request);
  const query = new URL(request.url).searchParams.get("q") ?? "";
  const normalized = normalizeName(query);
  if (normalized.length < MIN_SEARCH_LENGTH) {
    return problem(400, "query_too_short", t("api.queryTooShort", { min: MIN_SEARCH_LENGTH }));
  }
  if (normalized.length > MAX_QUERY_LENGTH) return problem(400, "query_too_long", t("api.queryTooLong"));

  const profiles = await getRepository().searchProfiles(normalized, MAX_RESULTS);
  return json({ profiles: profiles.map(({ id, displayName }) => ({ id, displayName })) });
}
