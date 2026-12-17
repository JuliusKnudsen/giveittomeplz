import { z } from "zod";
import { translatorFor } from "@/lib/i18n/server";
import { getRepository } from "@/lib/repository";
import { authenticate } from "@/lib/server/auth";
import { json, notFound, problem, unauthorized } from "@/lib/server/http";
import { limited } from "@/lib/server/rate-limit";

type Context = { params: Promise<{ listId: string }> };

const listIdSchema = z.string().regex(/^[A-Za-z0-9_-]{8,40}$/);

/** Shared by every method: signed-in user, a well-formed list id, and a per-user rate limit. */
async function resolve(
  request: Request,
  { params }: Context,
): Promise<{ uid: string; listId: string } | { response: Response }> {
  const user = await authenticate(request);
  if (!user) return { response: unauthorized(request) };
  const blocked = limited(request, "saved", 60, 60_000, user.uid);
  if (blocked) return { response: blocked };

  const listId = listIdSchema.safeParse((await params).listId);
  if (!listId.success) return { response: notFound(request) };
  return { uid: user.uid, listId: listId.data };
}

/** Whether the signed-in user has saved this list, so the list page can show the right button. */
export async function GET(request: Request, context: Context) {
  const resolved = await resolve(request, context);
  if ("response" in resolved) return resolved.response;
  return json({ saved: await getRepository().isListSaved(resolved.uid, resolved.listId) });
}

/** Saving is idempotent. Private lists look like missing ones. */
export async function PUT(request: Request, context: Context) {
  const resolved = await resolve(request, context);
  if ("response" in resolved) return resolved.response;

  const result = await getRepository().saveList(resolved.uid, resolved.listId);
  if (result === "not_found") return notFound(request);
  const { t } = translatorFor(request);
  if (result === "own_list") return problem(409, "own_list", t("api.ownList"));
  if (result === "limit_reached") return problem(409, "saved_limit_reached", t("api.savedLimitReached"));
  return json({ saved: true });
}

export async function DELETE(request: Request, context: Context) {
  const resolved = await resolve(request, context);
  if ("response" in resolved) return resolved.response;

  await getRepository().unsaveList(resolved.uid, resolved.listId);
  return new Response(null, { status: 204 });
}
