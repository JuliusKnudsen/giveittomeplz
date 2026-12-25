"use client";

import Link from "next/link";
import { useT } from "@/lib/i18n/client";

export function OtherHome() {
  const { t } = useT();
  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">{t("other.title")}</h1>
        <p className="max-w-2xl text-stone-600">{t("other.intro")}</p>
      </header>
      <ul className="grid gap-4 sm:grid-cols-2">
        <li>
          <Link href="/andet/sange" className="card block h-full space-y-1 transition hover:border-rose-300">
            <span aria-hidden className="text-2xl">
              🎶
            </span>
            <h2 className="text-lg font-semibold text-stone-900">{t("other.songs.title")}</h2>
            <p className="text-sm text-stone-600">{t("other.songs.teaser")}</p>
          </Link>
        </li>
      </ul>
    </div>
  );
}
