import type { PageAccess } from "@/lib/features";
import { getRepository } from "@/lib/repository";
import { featureOn, isAdmin, isSpecialUser } from "@/lib/server/admin";
import { authenticate } from "@/lib/server/auth";
import { json, notFound } from "@/lib/server/http";
import { maySeeOther, otherIsPublic } from "@/lib/server/other/access";
import { LIST_KINDS, roleOn } from "@/lib/shopping";

/** Tells the menu which hidden pages to show. Answers 404 to people who have none, so their existence is not revealed. */
export async function GET(request: Request) {
  const user = await authenticate(request);
  const songs = await maySeeOther(request);
  const special = user !== null && (await isSpecialUser(user.uid));
  const [shoppingOn, todoOn] = await Promise.all(LIST_KINDS.map(featureOn));
  // Somebody who is not special still sees the page for a list they were added to.
  const lists = user && !special && (shoppingOn || todoOn) ? await getRepository().listShoppingLists(user.uid) : [];
  const has = (kind: (typeof LIST_KINDS)[number]) => special || lists.some((list) => list.kind === kind && roleOn(list, user?.uid));
  const access: PageAccess = {
    // While the songs are open to everyone the footer links to them instead.
    songs: songs && !otherIsPublic(),
    shopping: shoppingOn && has("shopping"),
    todo: todoOn && has("todo"),
    admin: user !== null && isAdmin(user.uid),
  };
  if (!songs && !Object.values(access).some(Boolean)) return notFound(request);
  const response = json(access);
  response.headers.set("cache-control", "no-store");
  return response;
}
