"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { RequireAuth } from "@/components/require-auth";
import { api, ApiError } from "@/lib/api-client";
import type { WishList } from "@/lib/domain";

function Lists() {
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
        if (!cancelled) setError(e instanceof ApiError ? e.message : "Kunne ikke hente dine lister.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, getToken]);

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
      setError(e instanceof ApiError ? e.message : "Kunne ikke oprette listen.");
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold tracking-tight">Mine ønskelister</h1>

      <form onSubmit={create} className="card grid gap-3 sm:grid-cols-[1fr_12rem_auto] sm:items-end">
        <div>
          <label className="label" htmlFor="title">
            Ny liste
          </label>
          <input
            id="title"
            className="input"
            required
            maxLength={100}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="fx Mine 30 år 🎂"
          />
        </div>
        <div>
          <label className="label" htmlFor="date">
            Dato (valgfri)
          </label>
          <input id="date" type="date" className="input" value={occasionDate} onChange={(e) => setOccasionDate(e.target.value)} />
        </div>
        <button type="submit" className="btn-primary" disabled={busy}>
          Opret liste
        </button>
      </form>

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}

      {lists === null ? (
        <p className="text-stone-500">Indlæser…</p>
      ) : lists.length === 0 ? (
        <p className="text-stone-500">Du har ingen lister endnu. Opret din første ovenfor.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {lists.map((list) => (
            <li key={list.id}>
              <Link href={`/dashboard/${list.id}`} className="card block transition hover:border-rose-300 hover:shadow-md">
                <div className="font-semibold text-stone-900">{list.title}</div>
                <div className="mt-1 text-sm text-stone-500">
                  {list.visibility === "private" ? "🔒 Privat" : list.visibility === "public" ? "🌍 På min profil" : "🔗 Delt via link"}
                  {list.occasionDate && ` · ${new Date(list.occasionDate).toLocaleDateString("da-DK")}`}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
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
