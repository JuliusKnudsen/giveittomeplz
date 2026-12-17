import { profileInputSchema } from "@/lib/domain";
import { getRepository } from "@/lib/repository";
import { authenticate } from "@/lib/server/auth";
import { json, parseBody, unauthorized } from "@/lib/server/http";

/** The signed-in user's own profile. A profile exists only when they opted in to being found. */
export async function GET(request: Request) {
  const user = await authenticate(request);
  if (!user) return unauthorized(request);
  return json({ profile: await getRepository().getProfile(user.uid) });
}

export async function PUT(request: Request) {
  const user = await authenticate(request);
  if (!user) return unauthorized(request);

  const body = await parseBody(request, profileInputSchema);
  if ("response" in body) return body.response;

  const profile = await getRepository().upsertProfile(user.uid, body.data.displayName);
  return json({ profile });
}

/** Opting out: the person can no longer be found by name. Their lists keep working via direct links. */
export async function DELETE(request: Request) {
  const user = await authenticate(request);
  if (!user) return unauthorized(request);
  await getRepository().deleteProfile(user.uid);
  return new Response(null, { status: 204 });
}
