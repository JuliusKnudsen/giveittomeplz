import "server-only";
import { isOn, type Feature, type SiteAccess } from "@/lib/features";
import { getRepository } from "@/lib/repository";

const listed = (value: string | undefined, uid: string) => configured(value).includes(uid);

const configured = (value: string | undefined) =>
  (value ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);

/** Site owners are listed by Firebase uid in ADMIN_UIDS (comma separated). Nobody is admin by default, and nobody can become one on the page. */
export function isAdmin(uid: string): boolean {
  return listed(process.env.ADMIN_UIDS, uid);
}

/** Special because of the configuration (ADMIN_UIDS, SPECIAL_UIDS), whatever is chosen at /admin. */
export const fixedSpecialUids = () => [...new Set([...configured(process.env.ADMIN_UIDS), ...configured(process.env.SPECIAL_UIDS)])];

/**
 * Asked on nearly every request to the hidden pages, so the answer is kept for a few seconds. A change shows at once on the
 * server that made it, and within this time on the others.
 */
const KEEP_MS = 10_000;
const store = globalThis as unknown as { __siteAccess?: { at: number; value: Promise<SiteAccess> } };

export function siteAccess(): Promise<SiteAccess> {
  if (!store.__siteAccess || Date.now() - store.__siteAccess.at > KEEP_MS) {
    const value = getRepository().getSiteAccess();
    store.__siteAccess = { at: Date.now(), value };
    // A failed read must not be remembered.
    value.catch(() => forgetSiteAccess());
  }
  return store.__siteAccess.value;
}

export function forgetSiteAccess() {
  store.__siteAccess = undefined;
}

/** People who may see the hidden pages: chosen by the owner at /admin or listed in SPECIAL_UIDS. It gives no admin rights; admins always count. */
export async function isSpecialUser(uid: string): Promise<boolean> {
  return fixedSpecialUids().includes(uid) || (await siteAccess()).special.includes(uid);
}

export const featureOn = async (feature: Feature) => isOn((await siteAccess()).switches, feature);
