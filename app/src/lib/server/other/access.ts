import "server-only";
import { isAdmin } from "../admin";
import { authenticate } from "../auth";

/**
 * Who may see the "Andet" section: OTHER_VISIBILITY=everyone opens it, anything else (also when it is not set) keeps it
 * to the site owner (ADMIN_UIDS). Sign-in is only known to API calls, so in owner mode the pages themselves are sent
 * without any content and the browser asks /api/other for it with the owner's token.
 */
export const otherIsPublic = () => process.env.OTHER_VISIBILITY === "everyone";

export async function maySeeOther(request: Request): Promise<boolean> {
  if (otherIsPublic()) return true;
  const user = await authenticate(request);
  return user !== null && isAdmin(user.uid);
}
