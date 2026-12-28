import { z } from "zod";
import type { AdminUser } from "@/lib/features";
import { translatorFor } from "@/lib/i18n/server";
import { getRepository } from "@/lib/repository";
import { fixedSpecialUids } from "@/lib/server/admin";
import { json, parseBody, problem } from "@/lib/server/http";
import { requireOwner } from "@/lib/server/special";
import { searchUsers } from "@/lib/server/users";

const MAX_RESULTS = 50;

/** The owner's search among all accounts. A POST, because names and email addresses in a web address would end up in the server's logs. */
export async function POST(request: Request) {
  const owner = await requireOwner(request);
  if ("response" in owner) return owner.response;
  const body = await parseBody(request, z.object({ query: z.string().max(200) }));
  if ("response" in body) return body.response;
  try {
    const [{ users, more }, { special }] = await Promise.all([searchUsers(body.data.query, MAX_RESULTS), getRepository().getSiteAccess()]);
    const fixed = fixedSpecialUids();
    const found = users.map((user): AdminUser => ({ ...user, fixed: fixed.includes(user.uid), special: fixed.includes(user.uid) || special.includes(user.uid) }));
    const response = json({ users: found, more });
    response.headers.set("cache-control", "no-store");
    return response;
  } catch (error) {
    console.error("Could not search the accounts", error);
    return problem(502, "users_unavailable", translatorFor(request).t("api.usersUnavailable"));
  }
}
