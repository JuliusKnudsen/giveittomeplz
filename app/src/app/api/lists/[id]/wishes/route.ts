import { toOwnerWish, wishInputSchema, type WishCreate } from "@/lib/domain";
import { translatorFor } from "@/lib/i18n/server";
import { getRepository } from "@/lib/repository";
import { requireOwnedList } from "@/lib/server/guards";
import { json, notFound, parseBody } from "@/lib/server/http";
import { linkPriceUpdate, storableUrl } from "@/lib/server/lookup/link";
import { hit } from "@/lib/server/rate-limit";
import { siteCheckForUrl } from "@/lib/server/trust";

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
  if (input.url) {
    const url = await storableUrl(input.url);
    const wantsPrice = input.autoPrice && hit(`lookup-link:${owned.user.uid}`, 20, 60_000).ok;
    const wantsCheck = hit(`lookup-site:${owned.user.uid}`, 20, 60_000).ok;
    // Both lookups read the same page, so they run side by side and the page is fetched once thanks to caching.
    const [found, siteCheck] = await Promise.all([
      wantsPrice ? linkPriceUpdate(url) : null,
      wantsCheck ? siteCheckForUrl(url) : null,
    ]);
    input = { ...input, url, ...found, siteCheck };
  }

  const wish = await repository.addWish(id, input);
  return wish ? json({ wish: toOwnerWish(wish) }, 201) : notFound(request);
}
