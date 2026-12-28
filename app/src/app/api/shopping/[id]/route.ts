import { z } from "zod";
import { translatorFor } from "@/lib/i18n/server";
import { getRepository } from "@/lib/repository";
import { isSpecialUser } from "@/lib/server/admin";
import { notFound, parseBody, problem } from "@/lib/server/http";
import { openList, openOwnList, viewResponse } from "@/lib/server/lists";
import { limited } from "@/lib/server/rate-limit";
import { applyShoppingAction, LINK_ACCESS, MAX_SHOPPING_ENTRIES, MAX_SHOPPING_TITLE, shoppingActionSchema } from "@/lib/shopping";

type Context = { params: Promise<{ id: string }> };

/** `?since=<version>` is asked every few seconds while the page is open, and answers 204 when nothing is new. */
export async function GET(request: Request, { params }: Context) {
  const blocked = limited(request, "shopping-read", 400, 60_000);
  if (blocked) return blocked;
  const { id } = await params;
  const access = await openList(request, id);
  if ("response" in access) return access.response;
  const { list, user } = access;
  if (new URL(request.url).searchParams.get("since") === String(list.version)) return new Response(null, { status: 204 });
  // A special user who opens a shared list finds it in their own overview afterwards.
  if (user && !list.members.includes(user.uid) && (await isSpecialUser(user.uid))) await getRepository().joinShoppingList(id, user.uid);
  return viewResponse(list, user?.uid);
}

export async function POST(request: Request, { params }: Context) {
  const blocked = limited(request, "shopping-write", 200, 60_000);
  if (blocked) return blocked;
  const { id } = await params;
  const access = await openList(request, id);
  if ("response" in access) return access.response;
  const { t } = translatorFor(request);
  if (access.role !== "edit") return problem(403, "read_only", t("api.listReadOnly"));
  const body = await parseBody(request, shoppingActionSchema);
  if ("response" in body) return body.response;
  const list = await getRepository().changeShoppingList(id, (current) => {
    const entries = applyShoppingAction(current, body.data, new Date().toISOString());
    return entries.length > MAX_SHOPPING_ENTRIES && entries.length > current.length ? null : entries;
  });
  if (list === "refused") return problem(409, "shopping_full", t("api.shoppingFull", { max: MAX_SHOPPING_ENTRIES }));
  return list ? viewResponse(list, access.user?.uid) : notFound(request);
}

/** Renames the list, or changes what its link gives. */
export async function PATCH(request: Request, { params }: Context) {
  const { id } = await params;
  const access = await openOwnList(request, id);
  if ("response" in access) return access.response;
  const body = await parseBody(request, z.object({ title: z.string().trim().min(1).max(MAX_SHOPPING_TITLE).optional(), link: z.enum(LINK_ACCESS).optional() }));
  if ("response" in body) return body.response;
  const list = await getRepository().updateShoppingList(id, body.data);
  return list ? viewResponse(list, access.user.uid) : notFound(request);
}

export async function DELETE(request: Request, { params }: Context) {
  const { id } = await params;
  const access = await openOwnList(request, id);
  if ("response" in access) return access.response;
  await getRepository().deleteShoppingList(id);
  return new Response(null, { status: 204 });
}
