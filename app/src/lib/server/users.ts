import "server-only";
import type { UserRecord } from "firebase-admin/auth";
import type { SiteUser } from "@/lib/features";
import { devAuthEnabled, devUsers } from "./auth";
import { adminAuth } from "./firebase-admin";

/** Firebase can only look up exact ids and addresses, so a search reads the accounts through. Plenty for a small site; raise it if the site grows. */
const PAGE = 1000;
const MAX_PAGES = 10;

const toSiteUser = (user: UserRecord): SiteUser => ({
  uid: user.uid,
  name: user.displayName ?? null,
  email: user.email ?? null,
  confirmed: user.emailVerified,
});

const devUser = (uid: string): SiteUser => {
  const name = uid.replace(/^dev-/, "");
  return { uid, name, email: `${name}@example.com`, confirmed: true };
};

/** Accounts whose name, email or id contains the text, newest first. An empty text finds everyone. */
export async function searchUsers(query: string, limit: number): Promise<{ users: SiteUser[]; more: boolean }> {
  const wanted = query.trim().toLocaleLowerCase("da");
  const matches = (user: SiteUser) => [user.name, user.email, user.uid].some((value) => value?.toLocaleLowerCase("da").includes(wanted));
  if (devAuthEnabled()) {
    const found = [...devUsers()].map(devUser).filter(matches);
    return { users: found.slice(0, limit), more: found.length > limit };
  }
  const found: { user: SiteUser; created: number }[] = [];
  let pageToken: string | undefined;
  for (let page = 0; page < MAX_PAGES; page++) {
    const result = await adminAuth().listUsers(PAGE, pageToken);
    for (const record of result.users) {
      const user = toSiteUser(record);
      if (matches(user)) found.push({ user, created: Date.parse(record.metadata.creationTime) });
    }
    pageToken = result.pageToken;
    if (!pageToken) break;
  }
  found.sort((a, b) => b.created - a.created);
  return { users: found.slice(0, limit).map(({ user }) => user), more: found.length > limit || pageToken !== undefined };
}

/** The accounts that still exist, in the order asked for. */
export async function findUsers(uids: string[]): Promise<SiteUser[]> {
  if (devAuthEnabled()) return uids.filter((uid) => devUsers().has(uid)).map(devUser);
  const byId = new Map<string, SiteUser>();
  for (let start = 0; start < uids.length; start += 100) {
    const { users } = await adminAuth().getUsers(uids.slice(start, start + 100).map((uid) => ({ uid })));
    for (const user of users) byId.set(user.uid, toSiteUser(user));
  }
  return uids.flatMap((uid) => byId.get(uid) ?? []);
}

/** Only an address its owner has confirmed: otherwise anyone could sign up with somebody else's and receive what was meant for them. */
export async function findUserByEmail(email: string): Promise<SiteUser | null> {
  if (devAuthEnabled()) return [...devUsers()].map(devUser).find((user) => user.email?.toLowerCase() === email.toLowerCase()) ?? null;
  const { users } = await adminAuth().getUsers([{ email }]);
  return users[0]?.emailVerified ? toSiteUser(users[0]) : null;
}
