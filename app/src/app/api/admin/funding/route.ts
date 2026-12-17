import { tipUpdateSchema } from "@/lib/domain";
import { translatorFor } from "@/lib/i18n/server";
import { getRepository } from "@/lib/repository";
import { isAdmin } from "@/lib/server/admin";
import { authenticate, type AuthUser } from "@/lib/server/auth";
import { json, parseBody, problem, unauthorized } from "@/lib/server/http";

async function requireAdmin(request: Request): Promise<{ user: AuthUser } | { response: Response }> {
  const user = await authenticate(request);
  if (!user) return { response: unauthorized(request) };
  if (!isAdmin(user.uid)) return { response: problem(403, "forbidden", translatorFor(request).t("api.forbidden")) };
  return { user };
}

export async function GET(request: Request) {
  const admin = await requireAdmin(request);
  if ("response" in admin) return admin.response;
  return json({ tips: await getRepository().getTips() });
}

/** Records how much was received as tips in a month (e.g. read from the MobilePay Box). */
export async function PUT(request: Request) {
  const admin = await requireAdmin(request);
  if ("response" in admin) return admin.response;

  const body = await parseBody(request, tipUpdateSchema);
  if ("response" in body) return body.response;

  await getRepository().setTip(body.data.month, body.data.amount);
  return json({ tips: await getRepository().getTips() });
}
