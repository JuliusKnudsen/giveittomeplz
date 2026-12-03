import "server-only";
import { isValidId } from "../ids";
import type { WishList } from "../domain";
import { getRepository } from "../repository";
import { authenticate, type AuthUser } from "./auth";
import { notFound, unauthorized } from "./http";

/**
 * Resolves the list for an owner-only endpoint. Lists owned by someone else
 * look exactly like missing lists, so their existence is not leaked.
 */
export async function requireOwnedList(
  request: Request,
  listId: string,
): Promise<{ user: AuthUser; list: WishList } | { response: Response }> {
  const user = await authenticate(request);
  if (!user) return { response: unauthorized() };
  if (!isValidId(listId)) return { response: notFound() };

  const list = await getRepository().getList(listId);
  if (!list || list.ownerId !== user.uid) return { response: notFound() };
  return { user, list };
}
