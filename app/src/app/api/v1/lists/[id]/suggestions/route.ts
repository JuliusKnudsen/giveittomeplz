import { ApiProblem, suggestions } from "@/lib/list-api";
import { getRepository } from "@/lib/repository";
import { apiJson, listNotFound, withListKey } from "@/lib/server/list-key";

const MAX_LIMIT = 100;

/** What is usually bought and not on the list now. `q` filters on the start of any word. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return withListKey(request, id, async () => {
    const query = new URL(request.url).searchParams;
    const limit = Number(query.get("limit") ?? 30);
    if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) throw new ApiProblem(400, "invalid_limit", `limit must be a whole number from 1 to ${MAX_LIMIT}`, "limit");
    const list = await getRepository().getShoppingList(id);
    if (!list) throw listNotFound();
    return apiJson({ suggestions: suggestions(list, limit, query.get("q") ?? "", Date.now()) });
  });
}
