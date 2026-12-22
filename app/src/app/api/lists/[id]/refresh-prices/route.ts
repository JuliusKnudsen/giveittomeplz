import { isValidId } from "@/lib/ids";
import { getRepository } from "@/lib/repository";
import { json, notFound } from "@/lib/server/http";
import { refreshStalePrices } from "@/lib/server/lookup/refresh";
import { hit, limited } from "@/lib/server/rate-limit";

type Context = { params: Promise<{ id: string }> };

/**
 * Called by the public list page. Re-reads automatic prices that are more than a day old. Anyone may call it, so it only
 * ever works on prices that are due, and is limited per caller and per list.
 */
export async function POST(request: Request, { params }: Context) {
  const blocked = limited(request, "refresh-prices", 12, 60_000);
  if (blocked) return blocked;

  const { id } = await params;
  if (!isValidId(id)) return notFound(request);
  const repository = getRepository();
  const list = await repository.getList(id);
  if (!list || list.visibility === "private") return notFound(request);

  // However many people open one list, it is refreshed at most a few times a minute.
  if (!hit(`refresh-list:${id}`, 3, 60_000).ok) return json({ updated: 0 });

  const updated = await refreshStalePrices(repository, id);
  const response = json({ updated });
  response.headers.set("cache-control", "no-store");
  return response;
}
