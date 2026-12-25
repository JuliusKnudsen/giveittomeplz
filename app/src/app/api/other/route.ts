import { json, notFound } from "@/lib/server/http";
import { maySeeOther, otherIsPublic } from "@/lib/server/other/access";

/** Tells the account page whether to show the way into the "Andet" section. Answers 404 so its existence is not revealed. */
export async function GET(request: Request) {
  if (!(await maySeeOther(request))) return notFound(request);
  const response = json({ ownerOnly: !otherIsPublic() });
  response.headers.set("cache-control", "no-store");
  return response;
}
