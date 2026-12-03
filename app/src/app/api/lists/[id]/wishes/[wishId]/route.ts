import { toOwnerWish, wishPatchSchema } from "@/lib/domain";
import { isValidId } from "@/lib/ids";
import { getRepository } from "@/lib/repository";
import { requireOwnedList } from "@/lib/server/guards";
import { json, notFound, parseBody } from "@/lib/server/http";

type Context = { params: Promise<{ id: string; wishId: string }> };

export async function PATCH(request: Request, { params }: Context) {
  const { id, wishId } = await params;
  const owned = await requireOwnedList(request, id);
  if ("response" in owned) return owned.response;
  if (!isValidId(wishId)) return notFound();

  const body = await parseBody(request, wishPatchSchema);
  if ("response" in body) return body.response;

  const wish = await getRepository().updateWish(id, wishId, body.data);
  return wish ? json({ wish: toOwnerWish(wish) }) : notFound();
}

export async function DELETE(request: Request, { params }: Context) {
  const { id, wishId } = await params;
  const owned = await requireOwnedList(request, id);
  if ("response" in owned) return owned.response;
  if (!isValidId(wishId)) return notFound();

  const deleted = await getRepository().deleteWish(id, wishId);
  return deleted ? new Response(null, { status: 204 }) : notFound();
}
