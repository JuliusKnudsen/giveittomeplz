import { hashSecret } from "@/lib/ids";
import { addItems, addItemsSchema, ApiProblem, apiItems } from "@/lib/list-api";
import { getRepository } from "@/lib/repository";
import { apiJson, listNotFound, readBody, withListKey } from "@/lib/server/list-key";

type Context = { params: Promise<{ id: string }> };

/** Adds items, all or none. With an `Idempotency-Key`, sending the same request again adds nothing. */
export async function POST(request: Request, { params }: Context) {
  const { id } = await params;
  return withListKey(request, id, async (key) => {
    const once = request.headers.get("idempotency-key")?.trim();
    if (once !== undefined && (once === "" || once.length > 200)) throw new ApiProblem(400, "invalid_idempotency_key", "Idempotency-Key must have 1 to 200 characters");
    const { items } = await readBody(request, addItemsSchema);
    const answer = await getRepository().workOnShoppingList(
      id,
      (list, timestamp) => {
        const { entries, results } = addItems(list, items, key.name, timestamp);
        return {
          entries,
          answer: (after) => {
            const shown = new Map(apiItems(after.entries).map((item) => [item.id, item]));
            return { version: after.version, results: results.map((result) => ({ status: result.status, item: shown.get(result.id)! })) };
          },
        };
      },
      once && hashSecret(once),
    );
    if (!answer) throw listNotFound();
    return apiJson(answer);
  });
}
