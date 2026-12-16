import "server-only";

/** Site owners are listed by Firebase uid in ADMIN_UIDS (comma separated). Nobody is admin by default. */
export function isAdmin(uid: string): boolean {
  return (process.env.ADMIN_UIDS ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .includes(uid);
}
