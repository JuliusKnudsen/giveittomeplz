import { toOwnerWish, wishInputSchema } from "@/lib/domain";
import { getRepository } from "@/lib/repository";
import { requireOwnedList } from "@/lib/server/guards";
import { json, notFound, parseBody } from "@/lib/server/http";

const MAX_WISHES_PER_LIST = 200;

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const owned = await requireOwnedList(request, id);
  if ("response" in owned) return owned.response;

  const body = await parseBody(request, wishInputSchema);
  if ("response" in body) return body.response;

  const repository = getRepository();
  if ((await repository.listWishes(id)).length >= MAX_WISHES_PER_LIST) {
    return json({ error: { code: "limit_reached", message: "Too many wishes on this list" } }, 422);
  }

  const wish = await repository.addWish(id, body.data);
  return wish ? json({ wish: toOwnerWish(wish) }, 201) : notFound();
}
