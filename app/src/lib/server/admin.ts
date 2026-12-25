import "server-only";

const listed = (value: string | undefined, uid: string) =>
  (value ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .includes(uid);

/** Site owners are listed by Firebase uid in ADMIN_UIDS (comma separated). Nobody is admin by default. */
export function isAdmin(uid: string): boolean {
  return listed(process.env.ADMIN_UIDS, uid);
}

/** People who may see the locked "Andet" section, by Firebase uid in SPECIAL_UIDS. It gives no admin rights; admins always count. */
export function isSpecialUser(uid: string): boolean {
  return listed(process.env.SPECIAL_UIDS, uid) || isAdmin(uid);
}
