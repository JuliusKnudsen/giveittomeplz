import { z } from "zod";
import { translatorFor } from "@/lib/i18n/server";
import { getRepository } from "@/lib/repository";
import { json, parseBody, problem } from "@/lib/server/http";
import { requireSpecialUser } from "@/lib/server/special";
import { MAX_TODO_TEXT, MAX_TODOS, MAX_TODOS_AT_ONCE } from "@/lib/todos";

const bodySchema = z.object({ texts: z.array(z.string().trim().min(1).max(MAX_TODO_TEXT)).min(1).max(MAX_TODOS_AT_ONCE) });

/** The signed-in special user's own todos. They are never shared, not even with other special users. */
export async function GET(request: Request) {
  const access = await requireSpecialUser(request, "todos");
  if ("response" in access) return access.response;
  const response = json({ todos: await getRepository().listTodos(access.user.uid) });
  response.headers.set("cache-control", "no-store");
  return response;
}

export async function POST(request: Request) {
  const access = await requireSpecialUser(request, "todos");
  if ("response" in access) return access.response;
  const body = await parseBody(request, bodySchema);
  if ("response" in body) return body.response;
  const repo = getRepository();
  if ((await repo.listTodos(access.user.uid)).length + body.data.texts.length > MAX_TODOS) {
    return problem(409, "todo_limit_reached", translatorFor(request).t("api.todoLimitReached", { max: MAX_TODOS }));
  }
  return json({ todos: await repo.addTodos(access.user.uid, body.data.texts) }, 201);
}
