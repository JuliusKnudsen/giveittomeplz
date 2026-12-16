"use client";

import { useAuth } from "./auth-provider";

/** The signed-in user's id, which the site owner puts in ADMIN_UIDS to get access to /admin/funding. */
export function UserIdNote() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <p className="text-xs text-stone-400">
      Bruger-id: <code className="select-all">{user.uid}</code>
    </p>
  );
}
