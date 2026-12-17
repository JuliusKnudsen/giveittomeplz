import { toOwnerWish } from "@/lib/domain";
import { translatorFor } from "@/lib/i18n/server";
import { isValidId } from "@/lib/ids";
import { getRepository } from "@/lib/repository";
import { requireOwnedList } from "@/lib/server/guards";
import { json, notFound, problem } from "@/lib/server/http";
import { linkPriceUpdate } from "@/lib/server/lookup/link";
import { limited } from "@/lib/server/rate-limit";

type Context = { params: Promise<{ id: string; wishId: string }> };

/** Re-reads the price from the wish's product link (owner only). */
export async function POST(request: Request, { params }: Context) {
  const { id, wishId } = await params;
  const owned = await requireOwnedList(request, id);
  if ("response" in owned) return owned.response;
  if (!isValidId(wishId)) return notFound(request);

  const blocked = limited(request, "lookup-link", 20, 60_000, owned.user.uid);
  if (blocked) return blocked;

  const repository = getRepository();
  const wish = await repository.getWish(id, wishId);
  if (!wish) return notFound(request);
  if (!wish.url) return problem(400, "no_link", translatorFor(request).t("api.noLink"));

  const found = await linkPriceUpdate(wish.url);
  if (!found) return json({ wish: toOwnerWish(wish), found: false });

  const updated = await repository.updateWish(id, wishId, found);
  return updated ? json({ wish: toOwnerWish(updated), found: true }) : notFound(request);
}
