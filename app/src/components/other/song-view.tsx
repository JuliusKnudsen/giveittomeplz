"use client";

import Link from "next/link";
import { useT } from "@/lib/i18n/client";
import type { Song } from "@/lib/songs";
import { OwnTextForm } from "./own-text-form";

export function SongView({ song, onSaved }: { song: Song; onSaved?: (lyrics: string | null) => void }) {
  const { t } = useT();
  const site = new URL(song.link).hostname.includes("wikisource") ? "Wikisource" : "Wikipedia";

  return (
    <article className="mx-auto max-w-2xl space-y-6">
      <header className="space-y-2">
        <Link href="/andet/sange" className="text-sm text-stone-500 hover:text-stone-800">
          {t("other.song.back")}
        </Link>
        <h1 lang="da" className="text-3xl font-bold tracking-tight">
          {song.title}
        </h1>
        <p className="text-sm text-stone-500">
          {t("other.song.words", { name: song.words ?? t("other.song.unknown") })} · {t("other.song.music", { name: song.music ?? t("other.song.unknown") })}
        </p>
      </header>

      {song.lyrics ? (
        <div lang="da" className="space-y-6 text-xl leading-relaxed text-stone-900">
          {song.lyrics.split("\n\n").map((verse, index) => (
            <p key={index} className="whitespace-pre-line">
              {verse}
            </p>
          ))}
        </div>
      ) : (
        <p className="rounded-xl bg-stone-100 p-4 text-stone-700">{t("other.song.noLyrics")}</p>
      )}

      {onSaved && (song.own || !song.lyrics) && <OwnTextForm song={song} onSaved={onSaved} />}

      <footer className="space-y-3 border-t border-stone-200 pt-4 text-sm text-stone-500">
        <a href={song.link} target="_blank" rel="noreferrer noopener" className={song.lyrics ? "underline" : "btn-primary"}>
          {t("other.song.link", { site })}
        </a>
        {song.free !== undefined && song.lyrics && (
          <p>{song.free === "traditional" ? t("other.song.freeTraditional") : t("other.song.freeYear", { year: song.free })}</p>
        )}
        {song.own && <p>{t("other.own.note")}</p>}
      </footer>
    </article>
  );
}
