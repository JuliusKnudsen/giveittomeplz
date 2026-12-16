import { json } from "@/lib/server/http";
import { cheapestConfigured } from "@/lib/server/lookup/cheapest";

/** Lets the UI hide features that are not configured on this deployment. */
export async function GET() {
  const response = json({ cheapest: cheapestConfigured() });
  response.headers.set("cache-control", "no-store");
  return response;
}
