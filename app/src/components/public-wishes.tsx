"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { WishImage } from "@/components/wish-image";
import { useAuth } from "@/components/auth-provider";
import { StarBadge } from "@/components/star-badge";
import { PriceLabel } from "@/components/price-label";
import { SiteBadge } from "@/components/site-badge";
import { api, ApiError } from "@/lib/api-client";
import type { PublicWish } from "@/lib/domain";
import { useT } from "@/lib/i18n/client";
import { isPriceStale } from "@/lib/price-refresh";
import { removeReservationToken, saveReservationToken, useReservationTokens } from "@/lib/reservation-store";

function WishCard({
  listId,
  wish,
  token,
  readOnly,
}: {
  listId: string;
  wish: PublicWish;
  token: string | undefined;
  readOnly: boolean;
}) {
  const { t } = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const base = `/api/lists/${listId}/wishes/${wish.id}/reservation`;

  async function reserve(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await api<{ token: string }>(base, { method: "POST", body: { name } });
      saveReservationToken(listId, wish.id, result.token);
      setOpen(false);
    } catch (e) {
      setError(e instanceof ApiError && e.status === 409 ? t("visitor.wish.errorTaken") : t("visitor.wish.errorReserve"));
    } finally {
      setBusy(false);
      router.refresh();
    }
  }

  async function undo() {
    if (!token) return;
    setBusy(true);
    setError(null);
    try {
      await api(base, { method: "DELETE", headers: { "x-reservation-token": token } });
      removeReservationToken(listId, wish.id);
    } catch (e) {
      // A 403/409 means the token is no longer valid, so forget it either way.
      if (e instanceof ApiError && (e.status === 403 || e.status === 409)) removeReservationToken(listId, wish.id);
      else setError(t("visitor.wish.errorUndo"));
    } finally {
      setBusy(false);
      router.refresh();
    }
  }

  const mine = Boolean(token) && wish.reserved;

  const taken = wish.reserved && !mine;

  return (
    <li className={`card transition ${taken ? "border-dashed bg-stone-50/80" : ""}`}>
      <div className="flex gap-4">
        <div className={taken ? "opacity-60 grayscale" : ""}>
          <WishImage src={wish.imageUrl} alt={wish.title} />
        </div>
        <div className={`min-w-0 flex-1 ${taken ? "opacity-60" : ""}`}>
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
                <a href={wish.url} target="_blank" rel="noreferrer noopener nofollow" className="text-sm text-rose-700 hover:underline">
                  {t("visitor.wish.viewProduct")}
                </a>
              )}
              {wish.siteCheck && <SiteBadge check={wish.siteCheck} />}
            </div>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          {!readOnly && !wish.reserved && (
            <button type="button" className="btn-primary" onClick={() => setOpen(!open)} aria-expanded={open}>
              {t("visitor.wish.reserve")}
            </button>
          )}
          {wish.reserved && !mine && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-stone-100 px-3 py-1 text-sm font-medium text-stone-700">
              <span aria-hidden="true">🔒</span>
              {wish.reservedBy ? t("visitor.wish.reservedBy", { name: wish.reservedBy }) : t("visitor.wish.reserved")}
            </span>
          )}
          {mine && (
            <>
              <span className="rounded-full bg-green-100 px-3 py-1 text-sm text-green-800">{t("visitor.wish.reservedByYou")}</span>
              <button type="button" className="btn-ghost" disabled={busy} onClick={() => void undo()}>
                {t("visitor.wish.undo")}
              </button>
            </>
          )}
        </div>
      </div>

      {open && !wish.reserved && (
        <form onSubmit={reserve} className="mt-4 flex flex-col gap-2 border-t border-stone-100 pt-4 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="label" htmlFor={`name-${wish.id}`}>
              {t("visitor.wish.nameLabel")}
            </label>
            <input id={`name-${wish.id}`} className="input" maxLength={50} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <button type="submit" className="btn-primary" disabled={busy}>
            {t("visitor.wish.confirm")}
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}
    </li>
  );
}

export function PublicWishes({ listId, ownerId, wishes }: { listId: string; ownerId: string; wishes: PublicWish[] }) {
  const { t } = useT();
  const router = useRouter();
  const { user, loading } = useAuth();
  const tokens = useReservationTokens(listId);
  const priceCheckStarted = useRef(false);

  // Automatic prices older than a day are re-read from the shops in the background, once per visit. The page only
  // refreshes if something actually changed, so visitors never wait for it.
  useEffect(() => {
    if (priceCheckStarted.current) return;
    const now = Date.now();
    if (!wishes.some((wish) => isPriceStale(wish, now))) return;
    priceCheckStarted.current = true;
    api<{ updated: number }>(`/api/lists/${listId}/refresh-prices`, { method: "POST" })
      .then((result) => {
        if (result.updated > 0) router.refresh();
      })
      .catch(() => {
        // The saved prices stay as they are; nothing to tell the visitor.
      });
  }, [wishes, listId, router]);

  // The owner must not see who reserved what, so their view is read-only and carries no reservation state.
  const isOwner = user?.uid === ownerId;

  if (loading) return <p className="text-stone-500">{t("common.loading")}</p>;

  const visible = isOwner ? wishes.map((wish) => ({ ...wish, reserved: false, reservedBy: null })) : wishes;

  return (
    <div className="space-y-4">
      {isOwner ? (
        <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          {t("visitor.owner.notice")}{" "}
          <Link href={`/dashboard/${listId}`} className="font-medium underline">
            {t("visitor.owner.edit")}
          </Link>
        </div>
      ) : (
        <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-900">{t("visitor.list.intro")}</p>
      )}
      {wishes.length === 0 && <p className="text-stone-500">{t("visitor.wishes.empty")}</p>}
      <ul className="space-y-3">
        {visible.map((wish) => (
          <WishCard key={wish.id} listId={listId} wish={wish} token={isOwner ? undefined : tokens[wish.id]} readOnly={isOwner} />
        ))}
      </ul>
    </div>
  );
}
