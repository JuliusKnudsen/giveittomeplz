import { z } from "zod";
import { FEATURES, isOn, type AdminUser, type Feature } from "@/lib/features";
import { getRepository } from "@/lib/repository";
import { fixedSpecialUids, forgetSiteAccess } from "@/lib/server/admin";
import { json, parseBody } from "@/lib/server/http";
import { requireOwner } from "@/lib/server/special";
import { findUsers } from "@/lib/server/users";

/** Which of the special users' pages are on. Always read afresh, so the owner sees the real state. */
async function switches() {
  const access = await getRepository().getSiteAccess();
  return { access, features: Object.fromEntries(FEATURES.map((feature) => [feature, isOn(access.switches, feature)])) as Record<Feature, boolean> };
}

export async function GET(request: Request) {
  const owner = await requireOwner(request);
  if ("response" in owner) return owner.response;
  const { access, features } = await switches();
  const fixed = fixedSpecialUids();
  // The switches must work even when the accounts cannot be read, so that failure is told apart instead of failing everything.
  const special = await findUsers([...new Set([...fixed, ...access.special])]).then(
    (users) => users.map((user): AdminUser => ({ ...user, special: true, fixed: fixed.includes(user.uid) })),
    (error) => {
      console.error("Could not read the accounts", error);
      return null;
    },
  );
  const response = json({ features, special });
  response.headers.set("cache-control", "no-store");
  return response;
}

export async function PUT(request: Request) {
  const owner = await requireOwner(request);
  if ("response" in owner) return owner.response;
  const body = await parseBody(request, z.object({ feature: z.enum(FEATURES), on: z.boolean() }));
  if ("response" in body) return body.response;
  await getRepository().setFeature(body.data.feature, body.data.on);
  forgetSiteAccess();
  return json({ features: (await switches()).features });
}
