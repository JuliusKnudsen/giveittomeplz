import { isSpecialUser } from "@/lib/server/admin";
import { authenticate } from "@/lib/server/auth";
import { json, notFound } from "@/lib/server/http";
import { maySeeOther, otherIsPublic } from "@/lib/server/other/access";

/** Tells the menu what to show: the way into the locked "Andet" section, and the special users' own pages. Answers 404 so its existence is not revealed. */
export async function GET(request: Request) {
  if (!(await maySeeOther(request))) return notFound(request);
  const user = await authenticate(request);
  const response = json({ ownerOnly: !otherIsPublic(), special: user !== null && isSpecialUser(user.uid) });
  response.headers.set("cache-control", "no-store");
  return response;
}
