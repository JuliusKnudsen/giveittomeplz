import { toOwnerWish, wishPatchSchema, type WishUpdate } from "@/lib/domain";
import { isValidId } from "@/lib/ids";
import { getRepository } from "@/lib/repository";
import { requireOwnedList } from "@/lib/server/guards";
import { json, notFound, parseBody } from "@/lib/server/http";
import { linkPriceUpdate } from "@/lib/server/lookup/link";
import { hit } from "@/lib/server/rate-limit";

type Context = { params: Promise<{ id: string; wishId: string }> };

export async function PATCH(request: Request, { params }: Context) {
  const { id, wishId } = await params;
  const owned = await requireOwnedList(request, id);
  if ("response" in owned) return owned.response;
  if (!isValidId(wishId)) return notFound(request);

  const body = await parseBody(request, wishPatchSchema);
  if ("response" in body) return body.response;

  const repository = getRepository();
  let patch: WishUpdate = body.data;

  // Refresh the price from the link when the owner turns automatic prices on or changes the link.
  const existing = await repository.getWish(id, wishId);
  if (!existing) return notFound(request);
  const autoPrice = patch.autoPrice ?? existing.autoPrice;
  const url = patch.url !== undefined ? patch.url : existing.url;
  const turnedOn = patch.autoPrice === true && !existing.autoPrice;
  const linkChanged = patch.url !== undefined && patch.url !== existing.url;
  if (autoPrice && url && (turnedOn || linkChanged) && hit(`lookup-link:${owned.user.uid}`, 20, 60_000).ok) {
    const found = await linkPriceUpdate(url);
    if (found) patch = { ...patch, ...found };
  }

  const wish = await repository.updateWish(id, wishId, patch);
  return wish ? json({ wish: toOwnerWish(wish) }) : notFound(request);
}

export async function DELETE(request: Request, { params }: Context) {
  const { id, wishId } = await params;
  const owned = await requireOwnedList(request, id);
  if ("response" in owned) return owned.response;
  if (!isValidId(wishId)) return notFound(request);

  const deleted = await getRepository().deleteWish(id, wishId);
  return deleted ? new Response(null, { status: 204 }) : notFound(request);
}
