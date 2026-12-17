"use client";

import { useT } from "@/lib/i18n/client";
import { useAuth } from "./auth-provider";

/** The signed-in user's id, which the site owner puts in ADMIN_UIDS to get access to /admin/funding. */
export function UserIdNote() {
  const { user } = useAuth();
  const { t } = useT();
  if (!user) return null;
  return (
    <p className="text-xs text-stone-400">
      {t("auth.user.idLabel")} <code className="select-all">{user.uid}</code>
    </p>
  );
}
