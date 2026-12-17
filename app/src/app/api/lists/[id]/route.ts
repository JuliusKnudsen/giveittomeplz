import { listPatchSchema, toOwnerWish } from "@/lib/domain";
import { getRepository } from "@/lib/repository";
import { requireOwnedList } from "@/lib/server/guards";
import { json, notFound, parseBody } from "@/lib/server/http";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  const { id } = await params;
  const owned = await requireOwnedList(request, id);
  if ("response" in owned) return owned.response;

  const wishes = await getRepository().listWishes(id);
  return json({ list: owned.list, wishes: wishes.map(toOwnerWish) });
}

export async function PATCH(request: Request, { params }: Context) {
  const { id } = await params;
  const owned = await requireOwnedList(request, id);
  if ("response" in owned) return owned.response;

  const body = await parseBody(request, listPatchSchema);
  if ("response" in body) return body.response;

  const list = await getRepository().updateList(id, body.data);
  return list ? json({ list }) : notFound(request);
}

export async function DELETE(request: Request, { params }: Context) {
  const { id } = await params;
  const owned = await requireOwnedList(request, id);
  if ("response" in owned) return owned.response;

  await getRepository().deleteList(id);
  return new Response(null, { status: 204 });
}
