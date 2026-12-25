"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { useT } from "@/lib/i18n/client";
import type { Song } from "@/lib/songs";
import { OwnTextForm } from "./own-text-form";

const SIZES = ["text-lg", "text-xl", "text-2xl", "text-3xl", "text-4xl"];
const DEFAULT_SIZE = 2;
const SIZE_KEY = "giveittomeplz:song-size";
const SIZE_EVENT = "giveittomeplz:song-size-changed";

function subscribe(callback: () => void) {
  window.addEventListener(SIZE_EVENT, callback);
  return () => window.removeEventListener(SIZE_EVENT, callback);
}

function readSize(): number {
  try {
    const saved = Number(window.localStorage.getItem(SIZE_KEY) ?? DEFAULT_SIZE);
    return SIZES[saved] ? saved : DEFAULT_SIZE;
  } catch {
    return DEFAULT_SIZE;
  }
}

function saveSize(size: number) {
  try {
    window.localStorage.setItem(SIZE_KEY, String(size));
  } catch {
    // Without storage the size simply stays as it is.
  }
  window.dispatchEvent(new Event(SIZE_EVENT));
}

export function SongView({ song, onSaved }: { song: Song; onSaved?: (lyrics: string | null) => void }) {
  const { t } = useT();
  const size = useSyncExternalStore(subscribe, readSize, () => DEFAULT_SIZE);

  return (
    <article className="mx-auto max-w-2xl space-y-6">
      <header className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <Link href="/andet/sange" className="py-2 text-stone-500 hover:text-stone-800">
            {t("other.song.back")}
          </Link>
          {song.lyrics && (
            <div role="group" aria-label={t("other.song.size")} className="flex gap-2">
              <button type="button" className="btn-secondary h-11 w-11 text-base" aria-label={t("other.song.smaller")} disabled={size === 0} onClick={() => saveSize(size - 1)}>
                A−
              </button>
              <button type="button" className="btn-secondary h-11 w-11 text-xl" aria-label={t("other.song.larger")} disabled={size === SIZES.length - 1} onClick={() => saveSize(size + 1)}>
                A+
              </button>
            </div>
          )}
        </div>
        <h1 lang="da" className="text-3xl font-bold tracking-tight">
          {song.title}
        </h1>
      </header>

      {song.lyrics ? (
        <div lang="da" className={`space-y-[1.2em] ${SIZES[size]} leading-relaxed! text-stone-900`}>
          {song.lyrics.split("\n\n").map((verse, index) => (
            <p key={index} className="whitespace-pre-line">
              {verse}
            </p>
          ))}
        </div>
      ) : (
        <p className="rounded-xl bg-stone-100 p-4 text-stone-700">{t(onSaved ? "other.song.missing" : "other.song.noLyrics")}</p>
      )}

      {onSaved && (song.own || !song.lyrics) && <OwnTextForm song={song} onSaved={onSaved} />}

      <footer className="space-y-1 border-t border-stone-200 pt-4 text-sm text-stone-500">
        <p>
          {t("other.song.words", { name: song.words ?? t("other.song.unknown") })} · {t("other.song.music", { name: song.music ?? t("other.song.unknown") })}
        </p>
        {song.own && <p>{t("other.own.note")}</p>}
      </footer>
    </article>
  );
}
