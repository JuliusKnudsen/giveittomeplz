"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { api } from "@/lib/api-client";
import type { SavedListSummary } from "@/lib/domain";
import { formatDate } from "@/lib/format";
import { useT } from "@/lib/i18n/client";

/** The signed-in user's saved lists, for the dashboard. */
export function SavedLists() {
  const { user, getToken } = useAuth();
  const { t, rich, locale } = useT();
  const [lists, setLists] = useState<SavedListSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const uid = user?.uid;

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    (async () => {
      try {
        const data = await api<{ lists: SavedListSummary[] }>("/api/saved", { token: await getToken() });
        if (!cancelled) setLists(data.lists);
      } catch {
        if (!cancelled) setError(t("saved.loadFailed"));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [uid, getToken, t]);

  async function remove(list: SavedListSummary) {
    setError(null);
    try {
      await api(`/api/saved/${list.id}`, { method: "DELETE", token: await getToken() });
      setLists((current) => current?.filter((l) => l.id !== list.id) ?? null);
    } catch {
      setError(t("saved.removeFailed"));
    }
  }

  return (
    <section aria-labelledby="saved-lists-heading" className="space-y-3">
      <h2 id="saved-lists-heading" className="text-xl font-semibold text-stone-900">
        {t("saved.heading")}
      </h2>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}
      {lists === null && !error && <p className="text-sm text-stone-500">{t("saved.loading")}</p>}
      {lists?.length === 0 && (
        <div className="card text-sm text-stone-700">
          {rich("saved.emptyText", {
            link: (
              <Link href="/search" className="font-medium text-rose-700 underline">
                {t("saved.emptyLink")}
              </Link>
            ),
          })}
        </div>
      )}
      {lists && lists.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {lists.map((list) => (
            <li key={list.id} className="card flex items-start justify-between gap-3">
              <Link href={`/l/${list.id}`} className="min-w-0 flex-1 transition hover:text-rose-700">
                <span className="block truncate font-medium text-stone-900">{list.title}</span>
                <span className="mt-1 block text-sm text-stone-500">
                  {[
                    list.ownerName ? t("saved.ownerBy", { name: list.ownerName }) : null,
                    list.occasionDate ? formatDate(list.occasionDate, locale) : null,
                    list.wishCount === 1 ? t("saved.wishOne") : t("saved.wishMany", { count: list.wishCount }),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </Link>
              <button
                type="button"
                className="btn-ghost shrink-0"
                aria-label={t("saved.removeLabel", { title: list.title })}
                onClick={() => void remove(list)}
              >
                {t("saved.remove")}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
