"use client";

import { useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { api } from "@/lib/api-client";
import { useT } from "@/lib/i18n/client";
import { parseSongFile } from "@/lib/song-file";
import type { Song } from "@/lib/songs";

/** Loads many texts, shared by all special users, from one file on the user's own device. The file itself is never uploaded. */
export function ImportTexts({ songs, onSaved }: { songs: Song[]; onSaved: (id: string, lyrics: string | null) => void }) {
  const { t } = useT();
  const { getToken } = useAuth();
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<string[]>([]);

  async function load(file: File) {
    setBusy(true);
    setMessages([]);
    const failed: string[] = [];
    let saved = 0;
    try {
      const { texts, skipped } = parseSongFile(await file.text(), songs);
      for (const { id, title, lyrics } of texts) {
        try {
          const answer = await api<{ lyrics: string | null }>(`/api/other/songs/${id}`, { method: "PUT", body: { lyrics }, token: await getToken() });
          onSaved(id, answer.lyrics);
          saved += 1;
        } catch {
          failed.push(title);
        }
      }
      setMessages([
        saved > 0 || texts.length > 0 ? t("other.import.saved", { count: saved }) : t("other.import.nothing"),
        ...(skipped.length > 0 ? [t("other.import.skipped", { titles: skipped.join(", ") })] : []),
        ...(failed.length > 0 ? [t("other.import.failed", { titles: failed.join(", ") })] : []),
      ]);
    } catch {
      setMessages([t("other.import.unreadable")]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-2 border-t border-stone-200 pt-4">
      <label className={`btn-secondary cursor-pointer focus-within:outline-2 focus-within:outline-rose-500 ${busy ? "pointer-events-none opacity-50" : ""}`}>
        {t(busy ? "other.import.busy" : "other.import.button")}
        <input
          type="file"
          accept=".txt,text/plain"
          className="sr-only"
          disabled={busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            // Lets the same file be chosen again after it was changed.
            event.target.value = "";
            if (file) void load(file);
          }}
        />
      </label>
      <p className="text-xs text-stone-500">{t("other.import.hint")}</p>
      <div role="status" className="text-sm text-stone-700">
        {messages.map((message) => (
          <p key={message}>{message}</p>
        ))}
      </div>
    </section>
  );
}
