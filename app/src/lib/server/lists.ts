import "server-only";
import { isValidId } from "@/lib/ids";
import { getRepository } from "@/lib/repository";
import { roleOn, type ListKey, type ListRole, type ListSharing, type ShoppingList, type ShoppingView } from "@/lib/shopping";
import { featureOn } from "./admin";
import { authenticate, type AuthUser } from "./auth";
import { json, notFound } from "./http";

/** A shared list as the caller may use it. Someone without access gets the same 404 as for a list that does not exist, or while the page is switched off. */
export async function openList(request: Request, id: string): Promise<{ list: ShoppingList; user: AuthUser | null; role: ListRole } | { response: Response }> {
  const [list, user] = await Promise.all([isValidId(id) ? getRepository().getShoppingList(id) : null, authenticate(request)]);
  const role = list && roleOn(list, user?.uid);
  return list && role && (await featureOn(list.kind)) ? { list, user, role } : { response: notFound(request) };
}

/** The same for what only the owner may do: rename, delete and share. */
export async function openOwnList(request: Request, id: string): Promise<{ list: ShoppingList; user: AuthUser } | { response: Response }> {
  const access = await openList(request, id);
  if ("response" in access) return access;
  const { list, user } = access;
  return user && user.uid === list.ownerId ? { list, user } : { response: notFound(request) };
}

function fresh(data: unknown): Response {
  const response = json(data);
  response.headers.set("cache-control", "no-store");
  return response;
}

export function viewResponse(list: ShoppingList, uid: string | undefined): Response {
  const view: ShoppingView = {
    kind: list.kind,
    title: list.title,
    entries: list.entries,
    version: list.version,
    isOwner: list.ownerId === uid,
    canEdit: roleOn(list, uid) === "edit",
  };
  return fresh({ list: view });
}

/** Keys for outside programs belong to a shopping list, and only its owner sees them. */
export async function openOwnShoppingList(request: Request, id: string) {
  const access = await openOwnList(request, id);
  return "response" in access || access.list.kind === "shopping" ? access : { response: notFound(request) };
}

/** `secret` is only sent in the answer to creating the key. */
export async function keysResponse(listId: string, secret?: string): Promise<Response> {
  const keys: ListKey[] = await getRepository().listListKeys(listId);
  return fresh({ keys, ...(secret && { secret }) });
}

export function sharingResponse(list: ShoppingList): Response {
  const people = Object.entries(list.people)
    .map(([uid, person]) => ({ uid, ...person }))
    .sort((a, b) => a.name.localeCompare(b.name, "da"));
  return fresh({ link: list.link, people } satisfies ListSharing);
}
