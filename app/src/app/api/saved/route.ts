import { getRepository } from "@/lib/repository";
import { authenticate } from "@/lib/server/auth";
import { json, unauthorized } from "@/lib/server/http";
import { limited } from "@/lib/server/rate-limit";

/** The signed-in user's saved lists, newest first. Deleted and private lists are left out. */
export async function GET(request: Request) {
  const user = await authenticate(request);
  if (!user) return unauthorized(request);
  const blocked = limited(request, "saved", 60, 60_000, user.uid);
  if (blocked) return blocked;

  return json({ lists: await getRepository().listSavedLists(user.uid) });
}
