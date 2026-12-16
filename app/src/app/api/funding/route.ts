import { json } from "@/lib/server/http";
import { getFunding } from "@/lib/server/funding";
import { limited } from "@/lib/server/rate-limit";

/** Public cost-vs-tips numbers for the bar at the top of the site. */
export async function GET(request: Request) {
  const blocked = limited(request, "funding", 60, 60_000);
  if (blocked) return blocked;

  const response = json(await getFunding());
  response.headers.set("cache-control", "public, max-age=300");
  return response;
}
