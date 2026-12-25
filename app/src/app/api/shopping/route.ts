import { z } from "zod";
import { newId } from "@/lib/ids";
import { translatorFor } from "@/lib/i18n/server";
import { getRepository } from "@/lib/repository";
import { json, parseBody, problem } from "@/lib/server/http";
import { requireSpecialUser } from "@/lib/server/special";
import { groupShopping, MAX_SHOPPING_LISTS, MAX_SHOPPING_TITLE, type ShoppingSummary } from "@/lib/shopping";
import { TEMPLATE_IDS, templateEntries } from "@/lib/shopping-templates";

const createSchema = z.object({
  title: z.string().trim().min(1).max(MAX_SHOPPING_TITLE),
  template: z.enum(TEMPLATE_IDS),
  locale: z.enum(["da", "en"]),
});

/** The lists a special user made or has opened. */
export async function GET(request: Request) {
  const access = await requireSpecialUser(request, "shopping-lists");
  if ("response" in access) return access.response;
  const lists = await getRepository().listShoppingLists(access.user.uid);
  const summaries: ShoppingSummary[] = lists.map((list) => {
    const { loose, categories } = groupShopping(list.entries);
    return {
      id: list.id,
      title: list.title,
      open: loose.length + categories.reduce((sum, group) => sum + group.items.length, 0),
      isOwner: list.ownerId === access.user.uid,
    };
  });
  const response = json({ lists: summaries });
  response.headers.set("cache-control", "no-store");
  return response;
}

export async function POST(request: Request) {
  const access = await requireSpecialUser(request, "shopping-lists");
  if ("response" in access) return access.response;
  const body = await parseBody(request, createSchema);
  if ("response" in body) return body.response;
  const repo = getRepository();
  if ((await repo.listShoppingLists(access.user.uid)).length >= MAX_SHOPPING_LISTS) {
    return problem(409, "shopping_limit_reached", translatorFor(request).t("api.shoppingListLimit", { max: MAX_SHOPPING_LISTS }));
  }
  const { title, template, locale } = body.data;
  const list = await repo.createShoppingList(access.user.uid, title, templateEntries(template, locale, newId));
  return json({ id: list.id }, 201);
}
