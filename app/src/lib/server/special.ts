import "server-only";
import { isAdmin } from "./admin";
import { authenticate, type AuthUser } from "./auth";
import { notFound } from "./http";
import { limited } from "./rate-limit";

/** For the owner's control page: everyone else gets the same 404 as for a page that does not exist. */
export async function requireOwner(request: Request): Promise<{ user: AuthUser } | { response: Response }> {
  const user = await authenticate(request);
  if (!user || !isAdmin(user.uid)) return { response: notFound(request) };
  const blocked = limited(request, "admin", 120, 60_000, user.uid);
  return blocked ? { response: blocked } : { user };
}
