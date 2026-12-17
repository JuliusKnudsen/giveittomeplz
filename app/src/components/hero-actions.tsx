"use client";

import Link from "next/link";
import { useT } from "@/lib/i18n/client";
import { useAuth } from "./auth-provider";

export function HeroActions() {
  const { user } = useAuth();
  const { t } = useT();

  return (
    <>
      {user ? (
        <Link href="/dashboard" className="btn-primary px-6 py-3 text-base">
          {t("home.hero.myLists")}
        </Link>
      ) : (
        <Link href="/login" className="btn-primary px-6 py-3 text-base">
          {t("home.hero.signIn")}
        </Link>
      )}
      <Link href="/search" className="btn-secondary px-6 py-3 text-base">
        {t("home.hero.search")}
      </Link>
    </>
  );
}
