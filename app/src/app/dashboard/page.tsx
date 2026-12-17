"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { RequireAuth } from "@/components/require-auth";
import { SavedLists } from "@/components/saved-lists";
import { api } from "@/lib/api-client";
import type { WishList } from "@/lib/domain";
import { intlLocale } from "@/lib/i18n/config";
import { useT } from "@/lib/i18n/client";
import { apiErrorMessage } from "@/components/price-tools";

function Lists() {
  const { t, locale } = useT();
  const { getToken, user } = useAuth();
  const router = useRouter();
  const [lists, setLists] = useState<WishList[] | null>(null);
  const [title, setTitle] = useState("");
  const [occasionDate, setOccasionDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const token = await getToken();
        const result = await api<{ lists: WishList[] }>("/api/lists", { token });
        if (!cancelled) setLists(result.lists);
      } catch (e) {
        if (!cancelled) setError(apiErrorMessage(t, e, "lists.dashboard.loadError"));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, getToken, t]);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const token = await getToken();
      const { list } = await api<{ list: WishList }>("/api/lists", {
        method: "POST",
        token,
        body: { title, occasionDate },
      });
      router.push(`/dashboard/${list.id}`);
    } catch (e) {
      setError(apiErrorMessage(t, e, "lists.dashboard.createError"));
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold tracking-tight">{t("lists.dashboard.title")}</h1>

      <form onSubmit={create} className="card grid gap-3 sm:grid-cols-[1fr_12rem_auto] sm:items-end">
        <div>
          <label className="label" htmlFor="title">
            {t("lists.dashboard.newList")}
          </label>
          <input
            id="title"
            className="input"
            required
            maxLength={100}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t("lists.dashboard.titlePlaceholder")}
          />
        </div>
        <div>
          <label className="label" htmlFor="date">
            {t("lists.dashboard.dateOptional")}
          </label>
          <input id="date" type="date" className="input" value={occasionDate} onChange={(e) => setOccasionDate(e.target.value)} />
        </div>
        <button type="submit" className="btn-primary" disabled={busy}>
          {t("lists.dashboard.create")}
        </button>
      </form>

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}

      {lists === null ? (
        <p className="text-stone-500">{t("common.loading")}</p>
      ) : lists.length === 0 ? (
        <p className="text-stone-500">{t("lists.dashboard.empty")}</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {lists.map((list) => (
            <li key={list.id}>
              <Link href={`/dashboard/${list.id}`} className="card block transition hover:border-rose-300 hover:shadow-md">
                <div className="font-semibold text-stone-900">{list.title}</div>
                <div className="mt-1 text-sm text-stone-500">
                  {t(`lists.dashboard.visibility.${list.visibility}`)}
                  {list.occasionDate && ` · ${new Date(list.occasionDate).toLocaleDateString(intlLocale(locale))}`}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <SavedLists />
    </div>
  );
}

export default function DashboardPage() {
  return (
    <RequireAuth>
      <Lists />
    </RequireAuth>
  );
}
