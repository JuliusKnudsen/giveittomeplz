import { toOwnerWish, wishInputSchema, type WishCreate } from "@/lib/domain";
import { translatorFor } from "@/lib/i18n/server";
import { getRepository } from "@/lib/repository";
import { requireOwnedList } from "@/lib/server/guards";
import { json, notFound, parseBody } from "@/lib/server/http";
import { linkPriceUpdate } from "@/lib/server/lookup/link";
import { hit } from "@/lib/server/rate-limit";

const MAX_WISHES_PER_LIST = 200;

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const owned = await requireOwnedList(request, id);
  if ("response" in owned) return owned.response;

  const body = await parseBody(request, wishInputSchema);
  if ("response" in body) return body.response;

  const repository = getRepository();
  if ((await repository.listWishes(id)).length >= MAX_WISHES_PER_LIST) {
    return json({ error: { code: "limit_reached", message: translatorFor(request).t("api.tooManyWishes") } }, 422);
  }

  let input: WishCreate = body.data;
  if (input.autoPrice && input.url && hit(`lookup-link:${owned.user.uid}`, 20, 60_000).ok) {
    const found = await linkPriceUpdate(input.url);
    if (found) input = { ...input, ...found };
  }

  const wish = await repository.addWish(id, input);
  return wish ? json({ wish: toOwnerWish(wish) }, 201) : notFound(request);
}
