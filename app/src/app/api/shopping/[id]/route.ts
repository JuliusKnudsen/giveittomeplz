import { z } from "zod";
import { isValidId } from "@/lib/ids";
import { translatorFor } from "@/lib/i18n/server";
import { getRepository } from "@/lib/repository";
import { isSpecialUser } from "@/lib/server/admin";
import { authenticate } from "@/lib/server/auth";
import { json, notFound, parseBody, problem } from "@/lib/server/http";
import { limited } from "@/lib/server/rate-limit";
import { applyShoppingAction, MAX_SHOPPING_ENTRIES, MAX_SHOPPING_TITLE, shoppingActionSchema, type ShoppingList, type ShoppingView } from "@/lib/shopping";

type Context = { params: Promise<{ id: string }> };

/** The id is a long secret: whoever has the link may see and change the entries. Only the owner may rename or delete the list. */

function view(list: ShoppingList, uid: string | undefined): Response {
  const result: ShoppingView = { title: list.title, entries: list.entries, version: list.version, isOwner: list.ownerId === uid };
  const response = json({ list: result });
  response.headers.set("cache-control", "no-store");
  return response;
}

/** `?since=<version>` is asked every few seconds while the page is open, and answers 204 when nothing is new. */
export async function GET(request: Request, { params }: Context) {
  const blocked = limited(request, "shopping-read", 400, 60_000);
  if (blocked) return blocked;
  const { id } = await params;
  if (!isValidId(id)) return notFound(request);
  const repo = getRepository();
  const list = await repo.getShoppingList(id);
  if (!list) return notFound(request);
  if (new URL(request.url).searchParams.get("since") === String(list.version)) return new Response(null, { status: 204 });
  const user = await authenticate(request);
  // A special user who opens a shared list finds it in their own overview afterwards.
  if (user && isSpecialUser(user.uid) && !list.members.includes(user.uid)) await repo.joinShoppingList(id, user.uid);
  return view(list, user?.uid);
}

export async function POST(request: Request, { params }: Context) {
  const blocked = limited(request, "shopping-write", 200, 60_000);
  if (blocked) return blocked;
  const { id } = await params;
  if (!isValidId(id)) return notFound(request);
  const body = await parseBody(request, shoppingActionSchema);
  if ("response" in body) return body.response;
  const list = await getRepository().changeShoppingList(id, (current) => {
    const entries = applyShoppingAction(current, body.data, new Date().toISOString());
    return entries.length > MAX_SHOPPING_ENTRIES && entries.length > current.length ? null : entries;
  });
  if (list === "refused") return problem(409, "shopping_full", translatorFor(request).t("api.shoppingFull", { max: MAX_SHOPPING_ENTRIES }));
  return list ? view(list, (await authenticate(request))?.uid) : notFound(request);
}

/** The list, if the caller owns it. Everyone else gets the same answer as for a list that does not exist. */
async function owned(request: Request, id: string) {
  const user = await authenticate(request);
  const list = user && isValidId(id) ? await getRepository().getShoppingList(id) : null;
  return user && list?.ownerId === user.uid ? user : null;
}

export async function PATCH(request: Request, { params }: Context) {
  const { id } = await params;
  const user = await owned(request, id);
  if (!user) return notFound(request);
  const body = await parseBody(request, z.object({ title: z.string().trim().min(1).max(MAX_SHOPPING_TITLE) }));
  if ("response" in body) return body.response;
  const list = await getRepository().renameShoppingList(id, body.data.title);
  return list ? view(list, user.uid) : notFound(request);
}

export async function DELETE(request: Request, { params }: Context) {
  const { id } = await params;
  if (!(await owned(request, id))) return notFound(request);
  await getRepository().deleteShoppingList(id);
  return new Response(null, { status: 204 });
}
