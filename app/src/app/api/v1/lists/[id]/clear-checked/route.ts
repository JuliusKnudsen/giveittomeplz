import { getRepository } from "@/lib/repository";
import { apiJson, listNotFound, withListKey } from "@/lib/server/list-key";

/** The same as "Tøm arkiv" on the website. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return withListKey(request, id, async () => {
    const answer = await getRepository().workOnShoppingList(id, (list) => {
      const entries = list.entries.filter((entry) => !entry.doneAt);
      return { entries, answer: (after) => ({ version: after.version, removed: list.entries.length - entries.length }) };
    });
    if (!answer) throw listNotFound();
    return apiJson(answer);
  });
}
