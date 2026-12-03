"use client";

import { useState } from "react";
import type { OwnerWish } from "@/lib/domain";

export interface WishFormValues {
  title: string;
  url: string;
  imageUrl: string;
  price: number | null;
  note: string;
}

export function WishForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: OwnerWish;
  submitLabel: string;
  onSubmit: (values: WishFormValues) => Promise<void>;
  onCancel?: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [url, setUrl] = useState(initial?.url ?? "");
  const [imageUrl, setImageUrl] = useState(initial?.imageUrl ?? "");
  const [price, setPrice] = useState(initial?.price?.toString() ?? "");
  const [note, setNote] = useState(initial?.note ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ title, url, imageUrl, price: price === "" ? null : Number(price), note });
      if (!initial) {
        setTitle("");
        setUrl("");
        setImageUrl("");
        setPrice("");
        setNote("");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Kunne ikke gemme ønsket.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label className="label" htmlFor="wish-title">
          Hvad ønsker du dig?
        </label>
        <input id="wish-title" className="input" required maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div>
        <label className="label" htmlFor="wish-url">
          Link til produktet (valgfri)
        </label>
        <input id="wish-url" type="url" className="input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
      </div>
      <div>
        <label className="label" htmlFor="wish-image">
          Billede-link (valgfri)
        </label>
        <input id="wish-image" type="url" className="input" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://…" />
      </div>
      <div>
        <label className="label" htmlFor="wish-price">
          Pris i kr. (valgfri)
        </label>
        <input id="wish-price" type="number" min={0} step="any" className="input" value={price} onChange={(e) => setPrice(e.target.value)} />
      </div>
      <div>
        <label className="label" htmlFor="wish-note">
          Note (valgfri)
        </label>
        <input id="wish-note" className="input" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="fx størrelse M, farve sort" />
      </div>
      <div className="flex items-center gap-2 sm:col-span-2">
        <button type="submit" className="btn-primary" disabled={busy}>
          {submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="btn-ghost" onClick={onCancel}>
            Annullér
          </button>
        )}
        {error && (
          <span role="alert" className="text-sm text-red-700">
            {error}
          </span>
        )}
      </div>
    </form>
  );
}
