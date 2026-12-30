import { apiList } from "@/lib/list-api";
import { getRepository } from "@/lib/repository";
import { apiJson, listNotFound, withListKey } from "@/lib/server/list-key";

type Context = { params: Promise<{ id: string }> };

/** Change the letter when the answer gets a new form, so nobody keeps an old one. */
const etagOf = (version: number) => `"a${version}"`;

export async function GET(request: Request, { params }: Context) {
  const { id } = await params;
  return withListKey(request, id, async () => {
    const list = await getRepository().getShoppingList(id);
    if (!list) throw listNotFound();
    const etag = etagOf(list.version);
    const headers = { etag, "cache-control": "private, no-cache" };
    const known = (request.headers.get("if-none-match") ?? "").split(",").map((tag) => tag.trim().replace(/^W\//, ""));
    if (known.includes(etag) || known.includes("*")) return new Response(null, { status: 304, headers });
    return apiJson(apiList(list), 200, headers);
  });
}
