"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useT } from "@/lib/i18n/client";
import { ImportTexts } from "./import-texts";
import { filterSongs, SONG_THEMES, type Song, type SongTheme } from "@/lib/songs";

const chip = (active: boolean) =>
  `rounded-full border px-3 py-1.5 text-sm transition ${
    active ? "border-rose-600 bg-rose-600 text-white" : "border-stone-300 bg-white text-stone-700 hover:border-rose-300"
  }`;

export function SongList({ songs, onSaved }: { songs: Song[]; onSaved?: (id: string, lyrics: string | null) => void }) {
  const { t } = useT();
  const [query, setQuery] = useState("");
  const [theme, setTheme] = useState<SongTheme | null>(null);
  const [withLyrics, setWithLyrics] = useState(false);
  const shown = useMemo(() => filterSongs(songs, { query, theme, withLyrics }), [songs, query, theme, withLyrics]);

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <Link href="/andet" className="text-sm text-stone-500 hover:text-stone-800">
          {t("other.back")}
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">{t("other.songs.title")}</h1>
        <p className="max-w-2xl text-stone-600">{t("other.songs.intro")}</p>
      </header>

      <div className="space-y-3">
        <label className="label" htmlFor="song-search">
          {t("other.songs.search")}
        </label>
        <input
          id="song-search"
          type="search"
          className="input"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("other.songs.searchPlaceholder")}
        />
        <div role="group" aria-label={t("other.songs.themes")} className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={theme === null} className={chip(theme === null)} onClick={() => setTheme(null)}>
            {t("other.theme.all")}
          </button>
          {SONG_THEMES.map((name) => (
            <button key={name} type="button" aria-pressed={theme === name} className={chip(theme === name)} onClick={() => setTheme(name)}>
              {t(`other.theme.${name}`)}
            </button>
          ))}
        </div>
        <label className="flex w-fit cursor-pointer items-center gap-2 text-sm text-stone-700">
          <input type="checkbox" className="h-4 w-4 accent-rose-600" checked={withLyrics} onChange={(event) => setWithLyrics(event.target.checked)} />
          {t("other.songs.onlyLyrics")}
        </label>
      </div>

      <p role="status" className="text-sm text-stone-500">
        {shown.length === 0 ? t("other.songs.none") : t("other.songs.count", { count: shown.length, total: songs.length })}
      </p>
      <ul className="divide-y divide-stone-200 overflow-hidden rounded-2xl border border-stone-200 bg-white empty:hidden">
        {shown.map((song) => (
          <li key={song.id}>
            <Link href={`/andet/sange/${song.id}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-4 hover:bg-rose-50">
              <span className="min-w-0">
                <span lang="da" className="block text-lg font-medium text-stone-900">
                  {song.title}
                </span>
                <span className="block text-xs text-stone-500">{song.themes.map((name) => t(`other.theme.${name}`)).join(" · ")}</span>
              </span>
              {!song.lyrics && <span className="text-xs text-stone-500">{t("other.songs.noText")}</span>}
            </Link>
          </li>
        ))}
      </ul>
      {onSaved && <ImportTexts songs={songs} onSaved={onSaved} />}
    </div>
  );
}
