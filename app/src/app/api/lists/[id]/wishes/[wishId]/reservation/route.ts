import { reserveInputSchema } from "@/lib/domain";
import { hashSecret, isValidId, newSecret } from "@/lib/ids";
import { translatorFor } from "@/lib/i18n/server";
import { getRepository } from "@/lib/repository";
import { json, notFound, parseBody, problem } from "@/lib/server/http";
import { limited } from "@/lib/server/rate-limit";

type Context = { params: Promise<{ id: string; wishId: string }> };

async function visibleList(id: string, wishId: string) {
  if (!isValidId(id) || !isValidId(wishId)) return null;
  const list = await getRepository().getList(id);
  return list && list.visibility !== "private" ? list : null;
}

/** Anonymous visitors reserve a wish. The returned token is the only way to cancel it. */
export async function POST(request: Request, { params }: Context) {
  const { t } = translatorFor(request);
  const blocked = limited(request, "reserve", 30, 60_000);
  if (blocked) return blocked;

  const { id, wishId } = await params;
  if (!(await visibleList(id, wishId))) return notFound(request);

  const body = await parseBody(request, reserveInputSchema, { optional: true });
  if ("response" in body) return body.response;

  const token = newSecret();
  const result = await getRepository().reserveWish(id, wishId, {
    reservedBy: body.data.name,
    tokenHash: hashSecret(token),
  });

  if (result === "not_found") return notFound(request);
  if (result === "already_reserved") {
    return problem(409, "already_reserved", t("api.alreadyReserved"));
  }
  return json({ token }, 201);
}

export async function DELETE(request: Request, { params }: Context) {
  const { t } = translatorFor(request);
  const { id, wishId } = await params;
  if (!(await visibleList(id, wishId))) return notFound(request);

  const token = request.headers.get("x-reservation-token");
  if (!token) return problem(401, "missing_token", t("api.missingToken"));

  const result = await getRepository().cancelReservation(id, wishId, token);
  if (result === "not_found") return notFound(request);
  if (result === "not_reserved") return problem(409, "not_reserved", t("api.notReserved"));
  if (result === "forbidden") return problem(403, "forbidden", t("api.invalidToken"));
  return new Response(null, { status: 204 });
}
