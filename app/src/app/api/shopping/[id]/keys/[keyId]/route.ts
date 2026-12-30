import { getRepository } from "@/lib/repository";
import { keysResponse, openOwnShoppingList } from "@/lib/server/lists";

/** Revokes a key at once. Revoking one that is already gone gives the same answer. */
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string; keyId: string }> }) {
  const { id, keyId } = await params;
  const access = await openOwnShoppingList(request, id);
  if ("response" in access) return access.response;
  await getRepository().revokeListKey(id, keyId);
  return keysResponse(id);
}
