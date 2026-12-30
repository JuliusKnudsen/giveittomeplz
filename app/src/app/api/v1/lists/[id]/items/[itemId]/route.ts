import { apiItems, patchItem, patchItemSchema } from "@/lib/list-api";
import { getRepository } from "@/lib/repository";
import { apiJson, listNotFound, readBody, withListKey } from "@/lib/server/list-key";

type Context = { params: Promise<{ id: string; itemId: string }> };

export async function PATCH(request: Request, { params }: Context) {
  const { id, itemId } = await params;
  return withListKey(request, id, async () => {
    const patch = await readBody(request, patchItemSchema);
    const answer = await getRepository().workOnShoppingList(id, (list, timestamp) => ({
      entries: patchItem(list.entries, itemId, patch, timestamp),
      answer: (after) => ({ version: after.version, item: apiItems(after.entries).find((item) => item.id === itemId)! }),
    }));
    if (!answer) throw listNotFound();
    return apiJson(answer);
  });
}

/** Deleting something that is already gone is fine. Categories cannot be deleted here. */
export async function DELETE(request: Request, { params }: Context) {
  const { id, itemId } = await params;
  return withListKey(request, id, async () => {
    const answer = await getRepository().workOnShoppingList(id, (list) => ({
      entries: list.entries.filter((entry) => entry.id !== itemId || entry.kind !== "item"),
      answer: (after) => ({ version: after.version }),
    }));
    if (!answer) throw listNotFound();
    return apiJson(answer);
  });
}
