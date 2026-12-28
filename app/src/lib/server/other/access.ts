import "server-only";
import { featureOn, isSpecialUser } from "../admin";
import { authenticate } from "../auth";

/**
 * Who may see the "Andet" section: OTHER_VISIBILITY=everyone opens it, anything else (also when it is not set) keeps it
 * to special users, and then the owner can also switch the songs off at /admin. Sign-in is only known to API calls, so while it is locked the pages themselves are sent
 * without any content and the browser asks /api/other for it with the user's token.
 */
export const otherIsPublic = () => process.env.OTHER_VISIBILITY === "everyone";

export async function maySeeOther(request: Request): Promise<boolean> {
  if (otherIsPublic()) return true;
  const user = await authenticate(request);
  return user !== null && (await featureOn("songs")) && (await isSpecialUser(user.uid));
}
