import { getRepository } from "@/lib/repository";
import { notFound } from "@/lib/server/http";
import { openOwnList, sharingResponse } from "@/lib/server/lists";

/** Takes a person off the list. They can still open it with the link, unless that is closed. */
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string; uid: string }> }) {
  const { id, uid } = await params;
  const access = await openOwnList(request, id);
  if ("response" in access) return access.response;
  if (!Object.hasOwn(access.list.people, uid)) return sharingResponse(access.list);
  const updated = await getRepository().setListPerson(id, uid, null);
  return updated ? sharingResponse(updated) : notFound(request);
}
