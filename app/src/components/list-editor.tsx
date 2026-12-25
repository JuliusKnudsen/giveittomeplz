"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { PriceLabel } from "@/components/price-label";
import { apiErrorMessage } from "@/components/price-tools";
import { RequireAuth } from "@/components/require-auth";
import { ShareBox } from "@/components/share-box";
import { SiteBadge } from "@/components/site-badge";
import { StarBadge } from "@/components/star-badge";
import { WishForm, type WishFormValues } from "@/components/wish-form";
import { WishImage } from "@/components/wish-image";
import { isAmazonLink } from "@/lib/amazon";
import { api, ApiError } from "@/lib/api-client";
import type { OwnerWish, Visibility, WishList } from "@/lib/domain";
import { useT } from "@/lib/i18n/client";
import { savedPriceChoice } from "@/lib/price-mode";
import { useCapabilities } from "@/lib/use-capabilities";

function Editor({ listId }: { listId: string }) {
  const { t, rich } = useT();
  const { getToken, user } = useAuth();
  const router = useRouter();
  const [list, setList] = useState<WishList | null>(null);
  const [wishes, setWishes] = useState<OwnerWish[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "missing">("loading");
  const [editingId, setEditingId] = useState<string | null>(null);
  /** The wish whose edit form should start comparing prices right away. */
  const [comparingId, setComparingId] = useState<string | null>(null);
  /** The wish that was just moved to another shop, as it was before, so the change can be undone. */
  const [switched, setSwitched] = useState<{ store: string; before: OwnerWish } | null>(null);
  const capabilities = useCapabilities();
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [occasionDate, setOccasionDate] = useState("");
  const [visibility, setVisibility] = useState<Visibility>("unlisted");
  const [saved, setSaved] = useState(false);
  const [tab, setTab] = useState<"wishes" | "settings">("wishes");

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
        else setError(t("lists.editor.loadError"));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, getToken, listId, t]);

  async function call<T>(path: string, method: string, body?: unknown): Promise<T> {
    try {
      return await api<T>(path, { method, body, token: await getToken() });
    } catch (e) {
      throw new Error(apiErrorMessage(t, e));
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

  async function updateWish(before: OwnerWish, values: WishFormValues, switchedTo: string | null) {
    const wishId = before.id;
    const { wish } = await call<{ wish: OwnerWish }>(`/api/lists/${listId}/wishes/${wishId}`, "PATCH", values);
    setWishes((current) => current.map((w) => (w.id === wishId ? wish : w)));
    setSwitched(switchedTo ? { store: switchedTo, before } : null);
    setEditingId(null);
  }

  /** Puts back the price and link a wish had before it was moved to another shop. */
  async function undoSwitch() {
    if (!switched) return;
    const { before } = switched;
    setError(null);
    try {
      const { wish } = await call<{ wish: OwnerWish }>(`/api/lists/${listId}/wishes/${before.id}`, "PATCH", {
        url: before.url,
        price: before.price,
        autoPrice: before.autoPrice,
        priceChoice: savedPriceChoice(before.priceInfo),
      });
      setWishes((current) => current.map((w) => (w.id === wish.id ? wish : w)));
      setSwitched(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function openEditor(wishId: string, comparePrices = false) {
    setComparingId(comparePrices ? wishId : null);
    setEditingId(wishId);
  }

  async function refreshPrice(wish: OwnerWish) {
    setError(null);
    try {
      const result = await call<{ wish: OwnerWish; found: boolean }>(`/api/lists/${listId}/wishes/${wish.id}/price`, "POST");
      setWishes((current) => current.map((w) => (w.id === wish.id ? result.wish : w)));
      if (!result.found) setError(t("lists.editor.priceReadFailed", { title: wish.title }));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function deleteWish(wish: OwnerWish) {
    if (!window.confirm(t("lists.editor.confirmDeleteWish", { title: wish.title }))) return;
    try {
      await call(`/api/lists/${listId}/wishes/${wish.id}`, "DELETE");
      setWishes((current) => current.filter((w) => w.id !== wish.id));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function deleteList() {
    if (!window.confirm(t("lists.editor.confirmDeleteList"))) return;
    try {
      await call(`/api/lists/${listId}`, "DELETE");
      router.push("/dashboard");
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (status === "loading") return <p className="py-12 text-center text-stone-500">{t("common.loading")}</p>;
  if (status === "missing" || !list) {
    return (
      <div className="card text-center">
        <p>{t("lists.editor.notFound")}</p>
        <Link href="/dashboard" className="btn-secondary mt-3">
          {t("lists.editor.backToLists")}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <Link href="/dashboard" className="text-sm text-stone-500 hover:text-stone-800">
          {t("lists.editor.back")}
        </Link>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">{list.title}</h1>
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      )}

      {list.visibility !== "private" && <ShareBox listId={list.id} />}

      <div role="tablist" aria-label={list.title} className="flex gap-1 border-b border-stone-200">
        {(["wishes", "settings"] as const).map((name) => (
          <button
            key={name}
            type="button"
            role="tab"
            id={`tab-${name}`}
            aria-selected={tab === name}
            aria-controls={`panel-${name}`}
            tabIndex={tab === name ? 0 : -1}
            onClick={() => setTab(name)}
            onKeyDown={(event) => {
              if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
                const next = name === "wishes" ? "settings" : "wishes";
                setTab(next);
                document.getElementById(`tab-${next}`)?.focus();
              }
            }}
            className={`-mb-px rounded-t-lg border-b-2 px-4 py-2.5 text-sm font-medium transition ${
              tab === name ? "border-rose-600 text-rose-700" : "border-transparent text-stone-500 hover:text-stone-800"
            }`}
          >
            {name === "wishes" ? t("lists.editor.tabWishes", { count: wishes.length }) : t("lists.editor.tabSettings")}
          </button>
        ))}
      </div>

      {tab === "wishes" && (
      <section id="panel-wishes" role="tabpanel" aria-labelledby="tab-wishes" className="space-y-4">
        <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-900">{t("lists.editor.surpriseNote")}</p>
        {wishes.length === 0 && <p className="text-stone-500">{t("lists.editor.noWishes")}</p>}
        <ul className="space-y-3">
          {wishes.map((wish) => (
            <li key={wish.id} className="card">
              {editingId === wish.id ? (
                <WishForm
                  initial={wish}
                  submitLabel={t("lists.editor.save")}
                  comparePrices={comparingId === wish.id}
                  onSubmit={(values, switchedTo) => updateWish(wish, values, switchedTo)}
                  onCancel={() => setEditingId(null)}
                />
              ) : (
                <div className="flex flex-wrap gap-4 sm:flex-nowrap">
                  <WishImage src={wish.imageUrl} alt={wish.title} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-stone-900">{wish.title}</span>
                      {wish.priority === "high" && <StarBadge />}
                    </div>
                    <div className="text-sm text-stone-500">
                      <PriceLabel price={wish.price} priceInfo={wish.priceInfo} />
                      {wish.note}
                    </div>
                    {(wish.url || wish.siteCheck) && (
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                        {wish.url && (
                          <a href={wish.url} target="_blank" rel="noreferrer noopener" className="text-sm text-rose-700 hover:underline">
                            {t("lists.editor.openLink")}
                          </a>
                        )}
                        {wish.siteCheck && <SiteBadge check={wish.siteCheck} />}
                      </div>
                    )}
                  </div>
                  <div className="flex basis-full flex-wrap gap-2 sm:max-w-64 sm:shrink-0 sm:basis-auto sm:justify-end sm:self-start">
                    {capabilities?.cheapest && (
                      <button type="button" className="btn-secondary" title={t("lists.compare.button")} onClick={() => openEditor(wish.id, true)}>
                        {t("lists.editor.checkCheaper")}
                      </button>
                    )}
                    {wish.autoPrice && wish.url && !isAmazonLink(wish.url) && (
                      <button type="button" className="btn-secondary" onClick={() => void refreshPrice(wish)}>
                        {t("lists.editor.updatePrice")}
                      </button>
                    )}
                    <button type="button" className="btn-secondary" onClick={() => openEditor(wish.id)}>
                      {t("lists.editor.edit")}
                    </button>
                    <button type="button" className="btn-danger" onClick={() => void deleteWish(wish)}>
                      {t("lists.editor.delete")}
                    </button>
                  </div>
                </div>
              )}
              {switched?.before.id === wish.id && editingId !== wish.id && (
                <div role="status" className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-900">
                  <span>{t("lists.switch.saved", { store: switched.store })}</span>
                  <button type="button" className="btn-secondary" onClick={() => void undoSwitch()}>
                    {t("lists.switch.undo")}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>

        <div className="card">
          <h3 className="mb-3 font-semibold">{t("lists.editor.addWish")}</h3>
          <WishForm submitLabel={t("lists.editor.addWish")} onSubmit={addWish} />
        </div>
      </section>
      )}

      {tab === "settings" && (
      <section id="panel-settings" role="tabpanel" aria-labelledby="tab-settings" className="card">
        <h2 className="text-xl font-semibold">{t("lists.editor.settings")}</h2>
        <p className="mb-4 mt-1 text-sm text-stone-500">{t("lists.editor.settingsIntro")}</p>
        <form onSubmit={saveList} className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="list-title">
              {t("lists.editor.titleLabel")}
            </label>
            <input id="list-title" className="input" required maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="list-description">
              {t("lists.editor.descriptionLabel")}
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
              {t("lists.editor.dateLabel")}
            </label>
            <input id="list-date" type="date" className="input" value={occasionDate} onChange={(e) => setOccasionDate(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="list-visibility">
              {t("lists.editor.visibilityLabel")}
            </label>
            <select
              id="list-visibility"
              className="input"
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as Visibility)}
            >
              <option value="unlisted">{t("lists.editor.visibility.unlisted")}</option>
              <option value="public">{t("lists.editor.visibility.public")}</option>
              <option value="private">{t("lists.editor.visibility.private")}</option>
            </select>
            {visibility === "public" && (
              <p className="mt-1 text-xs text-stone-500">
                {rich("lists.editor.publicHint", {
                  account: (
                    <a className="underline" href="/account">
                      {t("lists.editor.accountLink")}
                    </a>
                  ),
                })}
              </p>
            )}
          </div>
          <div className="flex items-center gap-3 sm:col-span-2">
            <button type="submit" className="btn-primary">
              {t("lists.editor.saveSettings")}
            </button>
            {saved && <span className="text-sm text-green-700">{t("lists.editor.saved")}</span>}
          </div>
        </form>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50/50 p-4">
          <div>
            <h3 className="text-sm font-semibold text-red-800">{t("lists.editor.dangerZone")}</h3>
            <p className="text-xs text-red-700">{t("lists.editor.dangerHint")}</p>
          </div>
          <button type="button" className="btn-danger" onClick={() => void deleteList()}>
            {t("lists.editor.deleteList")}
          </button>
        </div>
      </section>
      )}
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
