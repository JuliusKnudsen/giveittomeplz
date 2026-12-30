import { z } from "zod";
import { hashSecret } from "@/lib/ids";
import { translatorFor } from "@/lib/i18n/server";
import { getRepository } from "@/lib/repository";
import { notFound, parseBody, problem } from "@/lib/server/http";
import { newKeySecret } from "@/lib/server/list-key";
import { keysResponse, openOwnShoppingList } from "@/lib/server/lists";
import { limited } from "@/lib/server/rate-limit";
import { MAX_KEY_NAME, MAX_LIST_KEYS } from "@/lib/shopping";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  const { id } = await params;
  const access = await openOwnShoppingList(request, id);
  return "response" in access ? access.response : keysResponse(id);
}

/** Makes a key for one list. This answer is the only time its secret is shown. */
export async function POST(request: Request, { params }: Context) {
  const { id } = await params;
  const access = await openOwnShoppingList(request, id);
  if ("response" in access) return access.response;
  const blocked = limited(request, "list-keys", 30, 10 * 60_000, access.user.uid);
  if (blocked) return blocked;
  const body = await parseBody(request, z.object({ name: z.string().trim().min(1).max(MAX_KEY_NAME) }));
  if ("response" in body) return body.response;
  const secret = newKeySecret();
  const key = await getRepository().createListKey(id, body.data.name, hashSecret(secret));
  if (key === "full") return problem(409, "too_many_keys", translatorFor(request).t("api.tooManyKeys", { max: MAX_LIST_KEYS }));
  return key ? keysResponse(id, secret) : notFound(request);
}
