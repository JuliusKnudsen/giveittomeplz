"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { api } from "@/lib/api-client";
import { useT } from "@/lib/i18n/client";

/** The way into the section while it is hidden: shown on the account page, to the site owner only. */
export function OwnerOtherLink() {
  const { t } = useT();
  const { user, getToken } = useAuth();
  const [allowedUid, setAllowedUid] = useState<string | null>(null);
  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    getToken()
      .then((token) => api<{ ownerOnly: boolean }>("/api/other", { token }))
      .then(({ ownerOnly }) => {
        // When the section is open to everyone, the footer links to it instead.
        if (!cancelled && ownerOnly) setAllowedUid(uid);
      })
      .catch(() => {
        // Everyone but the owner gets a 404, which simply means no link.
      });
    return () => {
      cancelled = true;
    };
  }, [uid, getToken]);

  if (!uid || allowedUid !== uid) return null;
  return (
    <p className="text-sm text-stone-500">
      <Link href="/andet" className="underline underline-offset-2 hover:text-stone-800">
        {t("other.title")}
      </Link>{" "}
      {t("other.onlyYou")}
    </p>
  );
}
