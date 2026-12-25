import "server-only";
import { isSpecialUser } from "./admin";
import { authenticate, type AuthUser } from "./auth";
import { notFound } from "./http";
import { limited } from "./rate-limit";

/** For pages only special users know about: everyone else gets the same 404 as for a page that does not exist. */
export async function requireSpecialUser(request: Request, bucket: string): Promise<{ user: AuthUser } | { response: Response }> {
  const user = await authenticate(request);
  if (!user || !isSpecialUser(user.uid)) return { response: notFound(request) };
  const blocked = limited(request, bucket, 120, 60_000, user.uid);
  return blocked ? { response: blocked } : { user };
}
