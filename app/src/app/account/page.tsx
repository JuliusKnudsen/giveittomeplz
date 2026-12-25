"use client";

import { OwnerOtherLink } from "@/components/other/owner-link";
import { ProfileSettings } from "@/components/profile-settings";
import { RequireAuth } from "@/components/require-auth";
import { SecuritySettings } from "@/components/security-settings";
import { UserIdNote } from "@/components/user-id-note";
import { useT } from "@/lib/i18n/client";

export default function AccountPage() {
  const { t } = useT();

  return (
    <RequireAuth>
      <div className="space-y-6">
        <h1 className="text-3xl font-bold tracking-tight">{t("auth.account.title")}</h1>
        <ProfileSettings />
        <SecuritySettings />
        <OwnerOtherLink />
        <UserIdNote />
      </div>
    </RequireAuth>
  );
}
