"use client";

import Link from "next/link";
import { useT } from "@/lib/i18n/client";
import { useOtherAccess } from "./use-other-access";

/** A second way into the section while it is locked: shown on the account page, to special users only. */
export function OwnerOtherLink() {
  const { t } = useT();
  if (!useOtherAccess().songs) return null;
  return (
    <p className="text-sm text-stone-500">
      <Link href="/andet/sange" className="underline underline-offset-2 hover:text-stone-800">
        {t("other.menu")}
      </Link>{" "}
      {t("other.onlyYou")}
    </p>
  );
}
