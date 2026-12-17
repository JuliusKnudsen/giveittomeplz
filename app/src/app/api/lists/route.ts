import { listInputSchema } from "@/lib/domain";
import { getRepository } from "@/lib/repository";
import { authenticate } from "@/lib/server/auth";
import { json, parseBody, unauthorized } from "@/lib/server/http";

export async function GET(request: Request) {
  const user = await authenticate(request);
  if (!user) return unauthorized(request);
  return json({ lists: await getRepository().listListsByOwner(user.uid) });
}

export async function POST(request: Request) {
  const user = await authenticate(request);
  if (!user) return unauthorized(request);

  const body = await parseBody(request, listInputSchema);
  if ("response" in body) return body.response;

  const list = await getRepository().createList(user.uid, body.data);
  return json({ list }, 201);
}
