import { z } from "zod";
import { isValidUid } from "@/lib/ids";
import { getRepository } from "@/lib/repository";
import { fixedSpecialUids, forgetSiteAccess } from "@/lib/server/admin";
import { notFound, parseBody } from "@/lib/server/http";
import { requireOwner } from "@/lib/server/special";
import { findUsers } from "@/lib/server/users";

/** Makes an account a special user, or takes it back. Never gives admin rights. */
export async function PUT(request: Request, { params }: { params: Promise<{ uid: string }> }) {
  const owner = await requireOwner(request);
  if ("response" in owner) return owner.response;
  const { uid } = await params;
  const body = await parseBody(request, z.object({ special: z.boolean() }));
  if ("response" in body) return body.response;
  if (!isValidUid(uid) || fixedSpecialUids().includes(uid)) return notFound(request);
  // Taking access away must also work for an account that was deleted.
  if (body.data.special && (await findUsers([uid])).length === 0) return notFound(request);
  await getRepository().setSpecialUser(uid, body.data.special);
  forgetSiteAccess();
  return new Response(null, { status: 204 });
}
