"use client";

import { useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { api } from "@/lib/api-client";
import { useT } from "@/lib/i18n/client";
import { MAX_SONG_TEXT, type Song } from "@/lib/songs";

/** Lets a special user keep their own copy of a text that the page cannot show. It is saved to their account only. */
export function OwnTextForm({ song, onSaved }: { song: Song; onSaved: (lyrics: string | null) => void }) {
  const { t } = useT();
  const { getToken } = useAuth();
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  if (draft === null) {
    return (
      <button type="button" className="btn-secondary" onClick={() => setDraft(song.own ? (song.lyrics ?? "") : "")}>
        {t(song.own ? "other.own.edit" : "other.own.add")}
      </button>
    );
  }

  async function save(lyrics: string) {
    setBusy(true);
    setFailed(false);
    try {
      const saved = await api<{ lyrics: string | null }>(`/api/other/songs/${song.id}`, { method: "PUT", body: { lyrics }, token: await getToken() });
      setDraft(null);
      onSaved(saved.lyrics);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        void save(draft);
      }}
    >
      <label className="label" htmlFor="own-text">
        {t("other.own.label")}
      </label>
      <textarea
        id="own-text"
        lang="da"
        rows={14}
        autoFocus
        maxLength={MAX_SONG_TEXT}
        className="input"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        aria-describedby="own-text-hint"
      />
      <p id="own-text-hint" className="text-xs text-stone-500">
        {t("other.own.hint")}
      </p>
      {failed && (
        <p role="alert" className="text-sm text-red-700">
          {t("other.own.failed")}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {/* Emptying the box and saving removes the text again. */}
        <button type="submit" className="btn-primary" disabled={busy || (!song.own && !draft.trim())}>
          {t(busy ? "other.own.saving" : "other.own.save")}
        </button>
        <button type="button" className="btn-ghost" disabled={busy} onClick={() => setDraft(null)}>
          {t("other.own.cancel")}
        </button>
      </div>
    </form>
  );
}
