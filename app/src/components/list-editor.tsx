"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { PriceLabel } from "@/components/price-label";
import { RequireAuth } from "@/components/require-auth";
import { ShareBox } from "@/components/share-box";
import { StarBadge } from "@/components/star-badge";
import { WishForm, type WishFormValues } from "@/components/wish-form";
import { WishImage } from "@/components/wish-image";
import { api, ApiError } from "@/lib/api-client";
import type { OwnerWish, Visibility, WishList } from "@/lib/domain";

function Editor({ listId }: { listId: string }) {
  const { getToken, user } = useAuth();
  const router = useRouter();
  const [list, setList] = useState<WishList | null>(null);
  const [wishes, setWishes] = useState<OwnerWish[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "missing">("loading");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [occasionDate, setOccasionDate] = useState("");
  const [visibility, setVisibility] = useState<Visibility>("unlisted");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const token = await getToken();
        const data = await api<{ list: WishList; wishes: OwnerWish[] }>(`/api/lists/${listId}`, { token });
        if (cancelled) return;
        setList(data.list);
        setWishes(data.wishes);
        setTitle(data.list.title);
        setDescription(data.list.description);
        setOccasionDate(data.list.occasionDate ?? "");
        setVisibility(data.list.visibility);
        setStatus("ready");
      } catch (e) {
        if (cancelled) return;
        if (e instanceof ApiError && e.status === 404) setStatus("missing");
        else setError("Kunne ikke hente listen.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, getToken, listId]);

  async function call<T>(path: string, method: string, body?: unknown): Promise<T> {
    try {
      return await api<T>(path, { method, body, token: await getToken() });
    } catch (e) {
      throw new Error(e instanceof ApiError ? e.message : "Noget gik galt");
    }
  }

  async function saveList(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      const result = await call<{ list: WishList }>(`/api/lists/${listId}`, "PATCH", {
        title,
        description,
        occasionDate,
        visibility,
      });
      setList(result.list);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function addWish(values: WishFormValues) {
    const { wish } = await call<{ wish: OwnerWish }>(`/api/lists/${listId}/wishes`, "POST", values);
    setWishes((current) => [...current, wish]);
  }

  async function updateWish(wishId: string, values: WishFormValues) {
    const { wish } = await call<{ wish: OwnerWish }>(`/api/lists/${listId}/wishes/${wishId}`, "PATCH", values);
    setWishes((current) => current.map((w) => (w.id === wishId ? wish : w)));
    setEditingId(null);
  }

  async function refreshPrice(wish: OwnerWish) {
    setError(null);
    try {
      const result = await call<{ wish: OwnerWish; found: boolean }>(`/api/lists/${listId}/wishes/${wish.id}/price`, "POST");
      setWishes((current) => current.map((w) => (w.id === wish.id ? result.wish : w)));
      if (!result.found) setError(`Kunne ikke læse en pris fra linket til “${wish.title}”.`);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function deleteWish(wish: OwnerWish) {
    if (!window.confirm(`Slet “${wish.title}”?`)) return;
    try {
      await call(`/api/lists/${listId}/wishes/${wish.id}`, "DELETE");
      setWishes((current) => current.filter((w) => w.id !== wish.id));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function deleteList() {
    if (!window.confirm("Slet hele listen og alle ønsker? Det kan ikke fortrydes.")) return;
    try {
      await call(`/api/lists/${listId}`, "DELETE");
      router.push("/dashboard");
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (status === "loading") return <p className="py-12 text-center text-stone-500">Indlæser…</p>;
  if (status === "missing" || !list) {
    return (
      <div className="card text-center">
        <p>Vi kunne ikke finde den liste.</p>
        <Link href="/dashboard" className="btn-secondary mt-3">
          Tilbage til mine lister
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <Link href="/dashboard" className="text-sm text-stone-500 hover:text-stone-800">
          ← Mine lister
        </Link>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">{list.title}</h1>
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      )}

      {list.visibility !== "private" && <ShareBox listId={list.id} />}
      <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-900">
        🎁 Du kan ikke se, hvem der har reserveret hvad – så overraskelsen bevares. Undgå at åbne din egen delte liste.
      </p>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Ønsker ({wishes.length})</h2>
        {wishes.length === 0 && <p className="text-stone-500">Ingen ønsker endnu – tilføj det første nedenfor.</p>}
        <ul className="space-y-3">
          {wishes.map((wish) => (
            <li key={wish.id} className="card">
              {editingId === wish.id ? (
                <WishForm
                  initial={wish}
                  submitLabel="Gem"
                  onSubmit={(values) => updateWish(wish.id, values)}
                  onCancel={() => setEditingId(null)}
                />
              ) : (
                <div className="flex gap-4">
                  <WishImage src={wish.imageUrl} alt={wish.title} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-stone-900">{wish.title}</span>
                      {wish.priority === "high" && <StarBadge />}
                    </div>
                    <div className="text-sm text-stone-500">
                      <PriceLabel price={wish.price} priceInfo={wish.priceInfo} />
                      {wish.price !== null && wish.note && " · "}
                      {wish.note}
                    </div>
                    {wish.url && (
                      <a href={wish.url} target="_blank" rel="noreferrer noopener" className="text-sm text-rose-700 hover:underline">
                        Åbn link
                      </a>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
                    {wish.autoPrice && wish.url && (
                      <button type="button" className="btn-secondary" onClick={() => void refreshPrice(wish)}>
                        Opdatér pris
                      </button>
                    )}
                    <button type="button" className="btn-secondary" onClick={() => setEditingId(wish.id)}>
                      Redigér
                    </button>
                    <button type="button" className="btn-danger" onClick={() => void deleteWish(wish)}>
                      Slet
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>

        <div className="card">
          <h3 className="mb-3 font-semibold">Tilføj ønske</h3>
          <WishForm submitLabel="Tilføj ønske" onSubmit={addWish} />
        </div>
      </section>

      <section className="card">
        <h2 className="mb-3 text-xl font-semibold">Indstillinger</h2>
        <form onSubmit={saveList} className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="list-title">
              Titel
            </label>
            <input id="list-title" className="input" required maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="list-description">
              Beskrivelse
            </label>
            <textarea
              id="list-description"
              className="input"
              rows={3}
              maxLength={1000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="list-date">
              Dato
            </label>
            <input id="list-date" type="date" className="input" value={occasionDate} onChange={(e) => setOccasionDate(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="list-visibility">
              Hvem kan se listen?
            </label>
            <select
              id="list-visibility"
              className="input"
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as Visibility)}
            >
              <option value="unlisted">Alle med linket</option>
              <option value="public">Offentlig: vises på min profil</option>
              <option value="private">Kun mig (privat)</option>
            </select>
            {visibility === "public" && (
              <p className="mt-1 text-xs text-stone-500">
                Listen vises på din profil, hvis du har slået søgning til under <a className="underline" href="/account">Konto</a>.
              </p>
            )}
          </div>
          <div className="flex items-center gap-3 sm:col-span-2">
            <button type="submit" className="btn-primary">
              Gem indstillinger
            </button>
            {saved && <span className="text-sm text-green-700">Gemt ✓</span>}
            <button type="button" className="btn-danger ml-auto" onClick={() => void deleteList()}>
              Slet liste
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export function ListEditor({ listId }: { listId: string }) {
  return (
    <RequireAuth>
      <Editor listId={listId} />
    </RequireAuth>
  );
}
