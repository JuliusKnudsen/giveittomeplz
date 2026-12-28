import { z } from "zod";
import { newId } from "@/lib/ids";
import { translatorFor } from "@/lib/i18n/server";
import { getRepository } from "@/lib/repository";
import { featureOn, isSpecialUser } from "@/lib/server/admin";
import { authenticate } from "@/lib/server/auth";
import { json, notFound, parseBody, problem } from "@/lib/server/http";
import { limited } from "@/lib/server/rate-limit";
import { groupShopping, LIST_KINDS, MAX_SHOPPING_LISTS, MAX_SHOPPING_TITLE, roleOn, type ShoppingSummary } from "@/lib/shopping";
import { TEMPLATE_IDS, templateEntries } from "@/lib/shopping-templates";

const createSchema = z.object({
  kind: z.enum(LIST_KINDS).default("shopping"),
  title: z.string().trim().min(1).max(MAX_SHOPPING_TITLE),
  template: z.enum(TEMPLATE_IDS),
  locale: z.enum(["da", "en"]),
});

/** `?kind=`: the lists a person made, opened or was added to. Only special users can make new ones; others see the page once somebody has added them. */
export async function GET(request: Request) {
  const user = await authenticate(request);
  if (!user) return notFound(request);
  const blocked = limited(request, "shopping-lists", 120, 60_000, user.uid);
  if (blocked) return blocked;
  const kind = new URL(request.url).searchParams.get("kind") === "todo" ? "todo" : "shopping";
  if (!(await featureOn(kind))) return notFound(request);
  const repo = getRepository();
  const canCreate = await isSpecialUser(user.uid);
  if (kind === "todo" && canCreate) await repo.moveTodosToList(user.uid, translatorFor(request).t("api.firstTodoList"));
  const lists = (await repo.listShoppingLists(user.uid)).filter((list) => list.kind === kind && roleOn(list, user.uid));
  if (!canCreate && lists.length === 0) return notFound(request);
  const summaries: ShoppingSummary[] = lists.map((list) => {
    const { loose, categories } = groupShopping(list.entries);
    return {
      id: list.id,
      title: list.title,
      open: loose.length + categories.reduce((sum, group) => sum + group.items.length, 0),
      isOwner: list.ownerId === user.uid,
    };
  });
  const response = json({ lists: summaries, canCreate });
  response.headers.set("cache-control", "no-store");
  return response;
}

export async function POST(request: Request) {
  const user = await authenticate(request);
  if (!user || !(await isSpecialUser(user.uid))) return notFound(request);
  const blocked = limited(request, "shopping-lists", 120, 60_000, user.uid);
  if (blocked) return blocked;
  const body = await parseBody(request, createSchema);
  if ("response" in body) return body.response;
  const { kind, title, template, locale } = body.data;
  if (!(await featureOn(kind))) return notFound(request);
  const repo = getRepository();
  if ((await repo.listShoppingLists(user.uid)).filter((list) => list.ownerId === user.uid).length >= MAX_SHOPPING_LISTS) {
    return problem(409, "shopping_limit_reached", translatorFor(request).t("api.shoppingListLimit", { max: MAX_SHOPPING_LISTS }));
  }
  // A shopping list is made to be shared; a todo list is private until its owner opens it.
  const link = kind === "shopping" ? "edit" : "none";
  const list = await repo.createShoppingList(user.uid, { kind, title, entries: templateEntries(template, locale, newId), link });
  return json({ id: list.id }, 201);
}
