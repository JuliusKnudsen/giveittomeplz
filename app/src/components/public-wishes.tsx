"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { WishImage } from "@/components/wish-image";
import { StarBadge } from "@/components/star-badge";
import { PriceLabel } from "@/components/price-label";
import { api, ApiError } from "@/lib/api-client";
import type { PublicWish } from "@/lib/domain";
import { removeReservationToken, saveReservationToken, useReservationTokens } from "@/lib/reservation-store";

function WishCard({ listId, wish, token }: { listId: string; wish: PublicWish; token: string | undefined }) {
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
      setError(e instanceof ApiError && e.status === 409 ? "Åh nej, en anden nåede lige at reservere den." : "Kunne ikke reservere. Prøv igen.");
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
      else setError("Kunne ikke fortryde. Prøv igen.");
    } finally {
      setBusy(false);
      router.refresh();
    }
  }

  const mine = Boolean(token) && wish.reserved;

  return (
    <li className={`card ${wish.reserved && !mine ? "opacity-70" : ""}`}>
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
            <a href={wish.url} target="_blank" rel="noreferrer noopener nofollow" className="text-sm text-rose-700 hover:underline">
              Se produktet ↗
            </a>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          {!wish.reserved && (
            <button type="button" className="btn-primary" onClick={() => setOpen(!open)} aria-expanded={open}>
              Reservér
            </button>
          )}
          {wish.reserved && !mine && (
            <span className="rounded-full bg-stone-100 px-3 py-1 text-sm text-stone-600">
              Reserveret{wish.reservedBy ? ` af ${wish.reservedBy}` : ""}
            </span>
          )}
          {mine && (
            <>
              <span className="rounded-full bg-green-100 px-3 py-1 text-sm text-green-800">Du har reserveret den ✓</span>
              <button type="button" className="btn-ghost" disabled={busy} onClick={() => void undo()}>
                Fortryd
              </button>
            </>
          )}
        </div>
      </div>

      {open && !wish.reserved && (
        <form onSubmit={reserve} className="mt-4 flex flex-col gap-2 border-t border-stone-100 pt-4 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="label" htmlFor={`name-${wish.id}`}>
              Dit navn (valgfrit – lad stå tomt for at være anonym)
            </label>
            <input id={`name-${wish.id}`} className="input" maxLength={50} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <button type="submit" className="btn-primary" disabled={busy}>
            Bekræft reservation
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

export function PublicWishes({ listId, wishes }: { listId: string; wishes: PublicWish[] }) {
  const tokens = useReservationTokens(listId);

  if (wishes.length === 0) return <p className="text-stone-500">Der er ingen ønsker på listen endnu.</p>;

  return (
    <ul className="space-y-3">
      {wishes.map((wish) => (
        <WishCard key={wish.id} listId={listId} wish={wish} token={tokens[wish.id]} />
      ))}
    </ul>
  );
}
