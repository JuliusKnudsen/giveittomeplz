"use client";

import Link from "next/link";
import { useT } from "@/lib/i18n/client";
import { useAuth } from "./auth-provider";
import { LanguageSwitch } from "./language-switch";
import { useOtherAccess } from "./other/use-other-access";

export function SiteHeader() {
  const { user, signOut } = useAuth();
  const { t } = useT();
  const access = useOtherAccess();

  return (
    <header className="border-b border-stone-200/70 bg-white/60 backdrop-blur">
      <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-2 px-4 py-3">
        <Link href="/" className="text-lg font-semibold tracking-tight whitespace-nowrap text-stone-900">
          🎁 GiveItToMePlz
        </Link>
        <nav className="flex flex-wrap items-center gap-1 sm:gap-2">
          <Link href="/search" className="btn-ghost px-3 whitespace-nowrap">
            {t("common.header.search")}
          </Link>
          {user ? (
            <>
              <Link href="/dashboard" className="btn-ghost px-3">
                {t("common.header.myLists")}
              </Link>
              {access.songs && (
                <Link href="/andet/sange" className="btn-ghost px-3">
                  {t("other.menu")}
                </Link>
              )}
              {access.shopping && (
                <Link href="/indkob" className="btn-ghost px-3">
                  {t("shopping.title")}
                </Link>
              )}
              {access.todo && (
                <Link href="/todo" className="btn-ghost px-3 whitespace-nowrap">
                  {t("todo.title")}
                </Link>
              )}
              {access.admin && (
                <Link href="/admin" className="btn-ghost px-3">
                  {t("admin.menu")}
                </Link>
              )}
              <Link href="/account" className="btn-ghost px-3">
                {t("common.header.account")}
              </Link>
              <button type="button" className="btn-secondary px-3" onClick={() => void signOut()}>
                {t("common.header.signOut")}
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="btn-ghost px-3 whitespace-nowrap">
                {t("common.header.signIn")}
              </Link>
              <Link href="/login" className="btn-primary whitespace-nowrap">
                <span className="sm:hidden">{t("common.header.createShort")}</span>
                <span className="hidden sm:inline">{t("common.header.create")}</span>
              </Link>
            </>
          )}
          <LanguageSwitch />
        </nav>
      </div>
    </header>
  );
}
