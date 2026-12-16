import { reserveInputSchema } from "@/lib/domain";
import { hashSecret, isValidId, newSecret } from "@/lib/ids";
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
  const blocked = limited(request, "reserve", 30, 60_000);
  if (blocked) return blocked;

  const { id, wishId } = await params;
  if (!(await visibleList(id, wishId))) return notFound();

  const body = await parseBody(request, reserveInputSchema, { optional: true });
  if ("response" in body) return body.response;

  const token = newSecret();
  const result = await getRepository().reserveWish(id, wishId, {
    reservedBy: body.data.name,
    tokenHash: hashSecret(token),
  });

  if (result === "not_found") return notFound();
  if (result === "already_reserved") {
    return problem(409, "already_reserved", "Someone else already reserved this wish");
  }
  return json({ token }, 201);
}

export async function DELETE(request: Request, { params }: Context) {
  const { id, wishId } = await params;
  if (!(await visibleList(id, wishId))) return notFound();

  const token = request.headers.get("x-reservation-token");
  if (!token) return problem(401, "missing_token", "Reservation token required");

  const result = await getRepository().cancelReservation(id, wishId, token);
  if (result === "not_found") return notFound();
  if (result === "not_reserved") return problem(409, "not_reserved", "Wish is not reserved");
  if (result === "forbidden") return problem(403, "forbidden", "Invalid reservation token");
  return new Response(null, { status: 204 });
}
