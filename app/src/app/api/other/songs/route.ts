import { json, notFound } from "@/lib/server/http";
import { maySeeOther } from "@/lib/server/other/access";
import { SONGS } from "@/lib/server/other/songs";

export async function GET(request: Request) {
  if (!(await maySeeOther(request))) return notFound(request);
  const response = json({ songs: SONGS });
  response.headers.set("cache-control", "no-store");
  return response;
}
