import { z } from "zod";
import { isValidUid } from "@/lib/ids";
import { translatorFor } from "@/lib/i18n/server";
import { getRepository } from "@/lib/repository";
import { notFound, parseBody, problem } from "@/lib/server/http";
import { openOwnList, sharingResponse } from "@/lib/server/lists";
import { limited } from "@/lib/server/rate-limit";
import { findUserByEmail } from "@/lib/server/users";
import { LIST_ROLES, MAX_LIST_PEOPLE } from "@/lib/shopping";

type Context = { params: Promise<{ id: string }> };

/** Either somebody found by name (they chose to be findable) or on the list already, or an exact email address. */
const personSchema = z.union([
  z.object({ uid: z.string().refine(isValidUid), role: z.enum(LIST_ROLES) }),
  z.object({ email: z.string().trim().pipe(z.email().max(200)), role: z.enum(LIST_ROLES) }),
]);

export async function GET(request: Request, { params }: Context) {
  const access = await openOwnList(request, (await params).id);
  return "response" in access ? access.response : sharingResponse(access.list);
}

/** Adds a person, or changes what somebody already added may do. */
export async function POST(request: Request, { params }: Context) {
  const { id } = await params;
  const access = await openOwnList(request, id);
  if ("response" in access) return access.response;
  const { list, user } = access;
  const body = await parseBody(request, personSchema);
  if ("response" in body) return body.response;
  const repo = getRepository();
  const { t } = translatorFor(request);
  const nobody = () => problem(404, "person_not_found", t("api.personNotFound"));

  let uid: string;
  let name: string;
  if ("email" in body.data) {
    // The answer shows whether an address has an account, so it cannot be asked often.
    const blocked = limited(request, "person-email", 30, 10 * 60_000, user.uid);
    if (blocked) return blocked;
    const found = await findUserByEmail(body.data.email);
    if (!found) return nobody();
    uid = found.uid;
    // Their real name is not revealed: the owner sees what they typed.
    name = body.data.email;
  } else {
    uid = body.data.uid;
    const known = Object.hasOwn(list.people, uid) ? list.people[uid].name : (await repo.getProfile(uid))?.displayName;
    if (known === undefined) return nobody();
    name = known;
  }
  if (uid === list.ownerId) return problem(409, "own_list", t("api.personIsOwner"));
  if (!Object.hasOwn(list.people, uid) && Object.keys(list.people).length >= MAX_LIST_PEOPLE) {
    return problem(409, "too_many_people", t("api.tooManyPeople", { max: MAX_LIST_PEOPLE }));
  }
  const updated = await repo.setListPerson(id, uid, { role: body.data.role, name });
  return updated ? sharingResponse(updated) : notFound(request);
}
