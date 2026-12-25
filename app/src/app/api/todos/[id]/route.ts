import { z } from "zod";
import { isValidId } from "@/lib/ids";
import { getRepository } from "@/lib/repository";
import { json, notFound, parseBody } from "@/lib/server/http";
import { requireSpecialUser } from "@/lib/server/special";

type Context = { params: Promise<{ id: string }> };

/** Checks a todo off, or opens it again. */
export async function PATCH(request: Request, { params }: Context) {
  const access = await requireSpecialUser(request, "todos");
  if ("response" in access) return access.response;
  const { id } = await params;
  if (!isValidId(id)) return notFound(request);
  const body = await parseBody(request, z.object({ done: z.boolean() }));
  if ("response" in body) return body.response;
  const todo = await getRepository().setTodoDone(access.user.uid, id, body.data.done);
  return todo ? json({ todo }) : notFound(request);
}

export async function DELETE(request: Request, { params }: Context) {
  const access = await requireSpecialUser(request, "todos");
  if ("response" in access) return access.response;
  const { id } = await params;
  if (!isValidId(id)) return notFound(request);
  await getRepository().deleteTodo(access.user.uid, id);
  return new Response(null, { status: 204 });
}
